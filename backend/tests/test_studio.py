import io
import json
import struct
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app
from backend.services import pipeline
from backend.services.avatar import validate_glb


class StudioTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        pipeline.cache.clear()
        stream = io.BytesIO()
        Image.new("RGB", (60, 80), "gray").save(stream, "PNG")
        self.photo = stream.getvalue()

    def test_chart_and_profiles(self):
        def score(size, width, style):
            response = self.client.post("/api/score", json={
                "style": style, "measurements": {"chest": 92}, "size": size, "chart": {"chest": width}})
            self.assertEqual(response.status_code, 200)
            self.assertTrue(0 <= response.json()["style_score"] <= 100)
            return response.json()["fit_score"]
        for style in range(11):
            self.assertLess(score("S", 86, style), score("L", 99, style))

    def test_profile_morph(self):
        def generate(age):
            result = self.client.post("/api/three-d", data={"profile": json.dumps({
                "gender": "male", "age": age, "measurements": {"height": 181, "weight": 72, "leg": 85}})})
            validate_glb(result.content)
            length = struct.unpack_from("<I", result.content, 12)[0]
            mesh = json.loads(result.content[20:20+length])["meshes"][0]
            self.assertEqual(mesh["primitives"][0]["targets"], [{"POSITION": 1}])
            return result.content
        self.assertNotEqual(generate(20), generate(60))

    def test_partner_click_and_private_status(self):
        response = self.client.post("/api/partner-click", json={"store": "Zara"})
        self.assertEqual(response.status_code, 204)
        files = {key: ("photo.png", self.photo, "image/png") for key in ("body", "clothing")}
        result = self.client.post("/api/tryon", files=files).json()
        self.assertEqual(result["provider"], "local-illustration")
        self.assertEqual(result["provider_reason"], "consent off")

    def test_provider_failure_classification(self):
        self.assertEqual(pipeline.failure_reason(httpx.TimeoutException("private")), "timeout")
        for status in (429, 503):
            response = httpx.Response(status, request=httpx.Request("GET", "https://example.test"))
            error = httpx.HTTPStatusError("private", request=response.request, response=response)
            self.assertEqual(pipeline.failure_reason(error), str(status))

    @patch("backend.services.products.fetch")
    def test_gallery_and_chart(self, fetch):
        url = "https://example.test/item"
        page = b'''<script type="application/ld+json">{"@type":"Product","image":["a","b"],
        "sizeChart":{"S":{"chest":90}}}</script><table><tr><th>Size</th><th>Bust (cm)</th></tr>
        <tr><td>L</td><td>110</td></tr></table>'''
        fetch.side_effect = [(url, "text/html", page)] + [(url, "image/png", self.photo)] * 2
        data = self.client.post("/api/product", json={"url": url}).json()
        self.assertEqual(len(data["gallery"]), 2)
        self.assertEqual(data["chart"], {"S": {"chest": 90}, "L": {"chest": 110}})

    @patch.dict("os.environ", {"TRYON_PROVIDER": "auto", "FASHN_API_KEY": ""})
    @patch("backend.services.pipeline.asyncio.sleep")
    @patch("backend.services.pipeline.space")
    def test_consent_retry_cache_and_fallback(self, space, sleep):
        files = {key: ("file.png", self.photo, "image/png") for key in ("body", "clothing")}

        def run(size="S", consent=True):
            return self.client.post("/api/tryon", files=files, data={
                "size": size, "external_consent": consent}).json()["provider"]
        self.assertEqual(run(consent=False), "local-illustration")
        space.assert_not_called()
        space.side_effect = [httpx.TimeoutException("timeout"), RuntimeError("429"), RuntimeError("503"),
                             pipeline.clean(self.photo), None, None]
        self.assertEqual(run(), "mirror")
        self.assertEqual(run(), "mirror")
        self.assertEqual(space.call_count, 4)
        self.assertEqual(run("L"), "local-illustration")
        self.assertEqual(space.call_count, 6)
