from abc import ABC, abstractmethod
import io
import json
import math
import struct

from backend.config import env
from backend.services.images import open_rgb
from backend.services.http_provider import post_limited


class ThreeDProvider(ABC):
    @abstractmethod
    async def generate(self, image: bytes) -> bytes:
        """Return a GLB file from an image."""


class LocalThreeDProvider(ThreeDProvider):
    async def generate(self, image: bytes) -> bytes:
        # A textured curved surface for integration testing, not 3D reconstruction.
        texture = open_rgb(image)
        texture.thumbnail((512, 512))
        jpeg = io.BytesIO()
        texture.save(jpeg, format="JPEG", quality=80)
        positions, normals, uvs, indices = [], [], [], []
        segments = 24
        for row, radius in enumerate((0.34, 0.30, 0.39, 0.30)):
            for col in range(segments + 1):
                angle = 2 * math.pi * col / segments
                x, z = math.cos(angle), math.sin(angle)
                positions.extend((radius * x, row * 0.45, radius * 0.48 * z))
                length = math.hypot(x, z / 0.48)
                normals.extend((x / length, 0, (z / 0.48) / length))
                uvs.extend((col / segments, 1 - row / 3))
        for row in range(3):
            for col in range(segments):
                a = row * (segments + 1) + col
                b = a + segments + 1
                indices.extend((a, b, a + 1, a + 1, b, b + 1))
        pack_f = lambda values: struct.pack("<" + "f" * len(values), *values)
        parts = [pack_f(positions), pack_f(normals), pack_f(uvs),
                 struct.pack("<" + "H" * len(indices), *indices), jpeg.getvalue()]
        binary = bytearray()
        views = []
        for part in parts:
            views.append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(part)})
            binary.extend(part)
            binary.extend(b"\0" * (-len(binary) % 4))
        count = len(positions) // 3
        doc = {
            "asset": {"version": "2.0", "generator": "Farelina local proxy"},
            "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}],
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2},
                                       "indices": 3, "material": 0}]}],
            "materials": [{"doubleSided": True, "pbrMetallicRoughness": {
                "baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 1}}],
            "textures": [{"source": 0}], "images": [{"bufferView": 4, "mimeType": "image/jpeg"}],
            "buffers": [{"byteLength": len(binary)}], "bufferViews": views,
            "accessors": [
                {"bufferView": 0, "componentType": 5126, "count": count, "type": "VEC3",
                 "min": [-0.39, 0, -0.1872], "max": [0.39, 1.35, 0.1872]},
                {"bufferView": 1, "componentType": 5126, "count": count, "type": "VEC3"},
                {"bufferView": 2, "componentType": 5126, "count": count, "type": "VEC2"},
                {"bufferView": 3, "componentType": 5123, "count": len(indices), "type": "SCALAR"},
            ],
        }
        header = json.dumps(doc, separators=(",", ":")).encode()
        header += b" " * (-len(header) % 4)
        total = 12 + 8 + len(header) + 8 + len(binary)
        return (struct.pack("<4sII", b"glTF", 2, total) +
                struct.pack("<I4s", len(header), b"JSON") + header +
                struct.pack("<I4s", len(binary), b"BIN\0") + binary)


class HttpThreeDProvider(ThreeDProvider):
    async def generate(self, image: bytes) -> bytes:
        url, key = env("THREED_API_URL"), env("THREED_API_KEY")
        if not url or not key:
            raise RuntimeError("HTTP 3D provider is not configured")
        data, _ = await post_limited(url, key, 32 * 1024 * 1024,
                                     files={"image": ("image", image, "application/octet-stream")})
        if not data.startswith(b"glTF"):
            raise RuntimeError("Expected GLB response")
        return data


def get_three_d_provider() -> ThreeDProvider:
    provider = env("THREED_PROVIDER", "local")
    if provider == "local":
        return LocalThreeDProvider()
    if provider == "http":
        return HttpThreeDProvider()
    raise RuntimeError("Unknown 3D provider")
