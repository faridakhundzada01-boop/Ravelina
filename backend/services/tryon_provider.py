from abc import ABC, abstractmethod
import io

from PIL import Image, ImageDraw, ImageOps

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
        tile = ImageOps.fit(garment, (box_w, box_h))
        mask = Image.new("L", tile.size)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, box_w - 1, box_h - 1),
                                               radius=max(1, box_w // 8), fill=220)
        base.paste(tile, ((w - box_w) // 2, int(h * .30)), mask)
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
