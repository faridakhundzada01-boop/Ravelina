import io
import struct
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app


def png():
    buffer = io.BytesIO()
    Image.new("RGB", (120, 160), "#b99b80").save(buffer, "PNG")
    return buffer.getvalue()


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()

    def test_health_and_score(self):
        self.assertEqual(self.client.get("/health").json()["status"], "ok")
        result = self.client.post("/api/score", json={"language": "en"})
        self.assertEqual(result.status_code, 200)
        self.assertTrue(0 <= result.json()["style_score"] <= 100)

    def test_invalid_score_payload_has_request_id_and_omits_input(self):
        response = self.client.post("/api/score", json={"age": "25", "extra": "private-value"})
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertEqual(len(response.headers["X-Request-ID"]), 32)
        self.assertNotIn("private-value", response.text)

    def test_tryon(self):
        files = {key: (key + ".png", png(), "image/png") for key in ("body", "clothing")}
        response = self.client.post("/api/tryon", files=files)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["preview"].startswith("data:image/jpeg;base64,"))

    @patch.dict("os.environ", {"TRYON_PROVIDER": "http", "TRYON_API_URL": "https://example.test", "TRYON_API_KEY": "test"})
    def test_external_tryon_requires_consent(self):
        self.assertEqual(self.client.get("/api/tryon/provider").json(), {"available": True})
        files = {key: (key + ".png", png(), "image/png") for key in ("body", "clothing")}
        self.assertEqual(self.client.post("/api/tryon", files=files).status_code, 422)

    def test_reject_invalid_image(self):
        files = {"body": ("bad.png", b"invalid", "image/png"), "clothing": ("ok.png", png(), "image/png")}
        self.assertEqual(self.client.post("/api/tryon", files=files).status_code, 400)

    def test_recommendations_and_glb(self):
        result = self.client.get("/api/recommendations", params={"language": "tr", "weather": "cold"})
        self.assertEqual(len(result.json()["suggestions"]), 2)
        model = self.client.post("/api/three-d", files={"image": ("x.png", png(), "image/png")})
        self.assertEqual(model.status_code, 200)
        magic, version, length = struct.unpack("<4sII", model.content[:12])
        self.assertEqual((magic, version, length), (b"glTF", 2, len(model.content)))
