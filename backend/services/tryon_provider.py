from abc import ABC, abstractmethod
import io

from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageChops

from backend.config import env
from backend.models import StyleContext
from backend.services.images import jpeg_data_url, open_rgb
from backend.services.http_provider import post_limited


class TryOnProvider(ABC):
    name: str

    @abstractmethod
    async def preview(self, body: bytes, clothing: bytes, context: StyleContext) -> str:
        """Return an image data URL for the preview."""


class LocalTryOnProvider(TryOnProvider):
    name = "local-illustration"

    async def preview(self, body: bytes, clothing: bytes, context: StyleContext) -> str:
        base = open_rgb(body)
        base.thumbnail((1200, 1200))
        garment = open_rgb(clothing)
        w, h = base.size
        box_w, box_h = max(1, int(w * .48)), max(1, int(h * .34))
        gw, gh = garment.size
        swatch = garment.crop((int(gw*.43), int(gh*.32), max(1, int(gw*.58)), max(1, int(gh*.48))))
        tile = ImageOps.fit(swatch, (box_w, box_h))
        x, y = (w-box_w)//2, int(h*.22)
        light = base.crop((x, y, x+box_w, y+box_h)).convert("L")
        light = light.filter(ImageFilter.GaussianBlur(max(1, box_w/25))).point(lambda v: 170+v//3)
        tile = ImageChops.multiply(tile, light.convert("RGB"))
        mask = Image.new("L", tile.size)
        outline = [(0,.21),(.25,.02),(.36,0),(.4,.12),(.5,.16),(.6,.12),(.64,0),(.75,.02),
                   (1,.21),(.92,.44),(.79,.37),(.81,.98),(.2,.98),(.21,.37),(.08,.44)]
        ImageDraw.Draw(mask).polygon([(round(a*(box_w-1)), round(b*(box_h-1))) for a,b in outline], fill=255)
        base.paste(tile, (x, y), mask.filter(ImageFilter.GaussianBlur(.6)))
        return jpeg_data_url(base)


class HttpTryOnProvider(TryOnProvider):
    """Adapter for an operator-controlled service with the documented multipart contract."""
    name = "http"

    async def preview(self, body: bytes, clothing: bytes, context: StyleContext) -> str:
        url, key = env("TRYON_API_URL"), env("TRYON_API_KEY")
        if not url or not key:
            raise RuntimeError("HTTP provider is not configured")
        data, content_type = await post_limited(url, key, 5 * 1024 * 1024,
            files={"body": ("body", body, "application/octet-stream"),
                   "clothing": ("clothing", clothing, "application/octet-stream")},
            data={"context": context.model_dump_json()})
        if content_type not in {"image/jpeg", "image/png", "image/webp"}:
            raise RuntimeError("Invalid provider response")
        with Image.open(io.BytesIO(data)) as image:
            if image.width * image.height > 16_000_000:
                raise RuntimeError("Provider image too large")
        return jpeg_data_url(open_rgb(data))


def get_tryon_provider() -> TryOnProvider:
    provider = env("TRYON_PROVIDER", "local")
    if provider == "local":
        return LocalTryOnProvider()
    if provider == "http":
        return HttpTryOnProvider()
    raise RuntimeError("Unknown try-on provider")
