import json
import logging
from time import perf_counter
from uuid import uuid4
from typing import Literal
from pydantic import BaseModel, ConfigDict

import httpx
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse, Response

from backend.config import cors_origins, env
from backend.models import (Country, Gender, Language, Occasion, Weather, ScoreRequest,
                            ScoreResult, StyleContext, TryOnResult)
from backend.services.avatar import router as avatar_router
from backend.services.products import router as product_router
from backend.services.weather import router as weather_router
from backend.services.images import average_hex, read_image
from backend.services.scoring import score_style
from backend.services import pipeline
from backend.services.morph import Profile, avatar_glb
from starlette.concurrency import run_in_threadpool
from backend.services.three_d_provider import get_three_d_provider


class BodyLimit:
    """Bound multipart requests before the form parser can spool uploads to disk."""
    def __init__(self, app, limit: int = 11 * 1024 * 1024):
        self.app = app
        self.limit = limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            return await self.app(scope, receive, send)
        chunks, size = [], 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            size += len(chunk)
            if size > self.limit:
                return await JSONResponse({"detail": "Request too large"}, status_code=413)(scope, receive, send)
            chunks.append(chunk)
            if not message.get("more_body", False):
                break
        body = b"".join(chunks)
        del chunks
        delivered = False

        async def replay():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()

        await self.app(scope, replay, send)


app = FastAPI(title="Farelina API", version="1.0.0")
app.include_router(weather_router)
app.include_router(avatar_router)
app.include_router(product_router)
app.add_middleware(BodyLimit)
app.add_middleware(CORSMiddleware, allow_origins=cors_origins(),
                   allow_methods=["GET", "POST", "DELETE"], allow_headers=["Content-Type", "X-Avatar-Job"])


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse({"detail": "Invalid request", "errors": [
        {"field": error["loc"], "code": error["type"]} for error in exc.errors()
    ]}, status_code=422)


@app.middleware("http")
async def observe_request(request, call_next):
    started = perf_counter()
    request_id = uuid4().hex
    failed = False
    try:
        response = await call_next(request)
    except Exception:
        failed = True
        response = JSONResponse({"detail": "Internal service error"}, status_code=500)
    response.headers["X-Request-ID"] = request_id
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    logging.getLogger("uvicorn.error").log(
        logging.ERROR if failed else logging.INFO,
        json.dumps({"event": "http_request", "id": request_id, "method": request.method,
                    "route": getattr(request.scope.get("route"), "path", "unmatched"),
                    "status": response.status_code,
                    "duration_ms": round((perf_counter() - started) * 1000, 1)}),
    )
    return response


# Aggregate counters are process-local and contain no user attributes.
partner_clicks = {"Zara": 0, "Mango": 0}


class PartnerClick(BaseModel):
    model_config = ConfigDict(extra="forbid")
    store: Literal["Zara", "Mango"]


@app.post("/api/partner-click", status_code=204)
async def partner_click(click: PartnerClick):
    # Count only the store, never customer attributes.
    partner_clicks[click.store] += 1
    return Response(status_code=204)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/api/score", response_model=ScoreResult)
async def score(request: ScoreRequest):
    return score_style(request)


@app.post("/api/three-d")
async def three_d(image: UploadFile | None = File(None), profile: str | None = Form(None, max_length=1024)):
    if profile:
        try:
            body = Profile.model_validate_json(profile)
        except ValueError:
            raise HTTPException(422, "Invalid avatar measurements") from None
        return Response(await run_in_threadpool(avatar_glb, body), media_type="model/gltf-binary")
    if not image:
        raise HTTPException(422, "Provide an image or profile")
    try:
        data = await read_image(image)
        try:
            model = await get_three_d_provider().generate(data)
        except (RuntimeError, httpx.HTTPError, OSError, ValueError) as exc:
            raise HTTPException(502, "3D provider unavailable") from exc
        return Response(model, media_type="model/gltf-binary",
                        headers={"Content-Disposition": 'attachment; filename="preview.glb"',
                                 "Cache-Control": "no-store"})
    finally:
        await image.close()


@app.get("/api/providers/status")
async def providers_status():
    # Configuration flags only. They do not attest to credentials or service availability.
    return {"hf_token_configured": bool(env("HF_TOKEN")),
            "fashn_key_configured": bool(env("FASHN_API_KEY")),
            "avatar_3d_key_configured": bool(env("AVATAR_3D_API_KEY")),
            "tryon_http_configured": bool(env("TRYON_API_URL") and env("TRYON_API_KEY"))}


@app.get("/api/tryon/provider")
def tryon_status():
    return {"available": bool(pipeline.chain())}


@app.post("/api/tryon", response_model=TryOnResult)
async def tryon(
    body: UploadFile = File(...), clothing: UploadFile = File(...),
    gender: Gender = Form("female"), country: Country = Form("AZ"), language: Language = Form("az"),
    occasion: Occasion = Form("casual"), weather: Weather = Form("mild"),
    age: int = Form(25, ge=1, le=120),
    reference_color: str = Form("#d6c3ad"),
    size: str = Form("M"), garment_type: str = Form("top"), external_consent: bool = Form(False),
):
    try:
        body_bytes = await read_image(body)
        clothing_bytes = await read_image(clothing)
        context = StyleContext(gender=gender, country=country, language=language, occasion=occasion, weather=weather, age=age)
        try:
            request = ScoreRequest(**context.model_dump(), garment_color=average_hex(clothing_bytes),
                                   reference_color=reference_color, size=size, garment_type=garment_type)
        except ValueError as exc:
            raise HTTPException(422, "Invalid color or garment type") from exc
        result = score_style(request)
        if env("TRYON_PROVIDER") == "http" and not external_consent:
            raise HTTPException(422, "Consent required for external fitting")
        name, preview, reason = await pipeline.preview(body_bytes, clothing_bytes, request, context, external_consent)
        return TryOnResult(**result.model_dump(), preview=preview, provider=name, provider_reason=reason)
    finally:
        await body.close()
        await clothing.close()


SUGGESTIONS = {
    "az": {
        "cold": "İsti qat və küləkdən qoruyan üst geyim seçin.",
        "mild": "Yüngül qatlar temperatur dəyişməsinə uyğundur.",
        "hot": "Nəfəs alan, yüngül parçalar seçin.",
        "rainy": "Suya davamlı üst geyim seçin.",
        "office": "Sadə rənglər və klassik biçimlər seçin.",
        "party": "Bir vurğulu rəng və uyğun aksesuar sınayın.",
        "sport": "Hərəkətə uyğun elastik geyim seçin.",
        "casual": "Rahat biçimləri neytral rənglərlə birləşdirin.",
    },
    "tr": {
        "cold": "Sıcak katmanlar ve rüzgâra dayanıklı dış giyim seçin.",
        "mild": "Hafif katmanlar değişen sıcaklıklara uygundur.",
        "hot": "Nefes alan hafif kumaşlar seçin.",
        "rainy": "Suya dayanıklı dış giyim seçin.",
        "office": "Sade renkler ve klasik kesimler seçin.",
        "party": "Vurgu rengi ve uyumlu aksesuar deneyin.",
        "sport": "Harekete uygun esnek giysiler seçin.",
        "casual": "Rahat kesimleri nötr renklerle birleştirin.",
    },
    "en": {
        "cold": "Choose warm layers and wind-resistant outerwear.",
        "mild": "Light layers work well for changing temperatures.",
        "hot": "Choose breathable, lightweight fabrics.",
        "rainy": "Choose water-resistant outerwear.",
        "office": "Try clean colors and classic cuts.",
        "party": "Try an accent color and a coordinated accessory.",
        "sport": "Choose stretch fabrics for movement.",
        "casual": "Pair relaxed cuts with neutral colors.",
    },
}


@app.get("/api/recommendations")
async def recommendations(language: Language = "az", country: Country = "AZ",
                          occasion: Occasion = "casual", weather: Weather = "mild"):
    return {"country": country, "language": language,
            "suggestions": [SUGGESTIONS[language][weather], SUGGESTIONS[language][occasion]]}
