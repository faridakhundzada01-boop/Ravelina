import io
import socket
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

import httpcore
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app
from backend.services.products import fetch, public_address


def swatch():
    data = io.BytesIO()
    Image.new("RGB", (80, 80), "#805627").save(data, "PNG")
    return data.getvalue()


class FittingTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_body_fit(self):
        def score(**fields):
            return self.client.post("/api/score", json=fields)
        details = {"size": "M", "measurements": {"chest": 100, "waist": 84, "shoulders": 45}}
        male = score(gender="male", **details)
        self.assertEqual(male.status_code, 200)
        self.assertGreater(male.json()["fit_score"], score(gender="female", **details).json()["fit_score"])
        self.assertLess(score(avatar_width=1.1, avatar_depth=1.1).json()["fit_score"],
                        score().json()["fit_score"])
        for invalid in ({"gender": "other"}, {"measurements": {"hips": -1}}, {"avatar_width": 9}):
            self.assertEqual(score(**invalid).status_code, 422)

    @patch("backend.services.products.fetch")
    def test_product_and_relative_image(self, get):
        url = "https://example.test/shop/top"
        page = b'''<meta property="og:image" content="../top.png">
          <script type="application/ld+json">{"mainEntity":{"@graph":[{"@type":["Product"],"size":"S",
          "brand":{"name":"Example"},"material":"Silk","color":"Red"}]}}</script>'''
        get.side_effect = [(url, "text/html", page), ("", "image/png", swatch())]
        r = self.client.post("/api/product", json={"url": url})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.headers["cache-control"], "no-store")
        self.assertEqual(get.call_args.args, ("https://example.test/top.png",))
        metadata = r.json()
        self.assertTrue(metadata.pop("image").startswith("data:image/jpeg;base64,"))
        self.assertEqual(metadata, {"size": "S", "brand": "Example", "material": "Silk", "color": "Red"})

    @patch("backend.services.products.fetch")
    def test_partial_metadata_or_manual_fallback(self, get):
        url = "https://example.test/top"
        get.side_effect = [(url, "text/html", b'<meta property="og:title" content="Organic Cotton">'),
                           (url, "image/png", b"invalid"), (url, "image/png", swatch())]
        self.assertEqual(self.client.post("/api/product", json={"url": url}).json(), {"name": "Organic Cotton"})
        self.assertEqual(self.client.post("/api/product", json={"url": url}).status_code, 422)
        self.assertIn("image", self.client.post("/api/product", json={"url": url}).json())

    @patch("backend.services.products.fetch")
    def test_product_timeout_preserves_details(self, get):
        url = "https://example.test/top"
        get.side_effect = [
            (url, "text/html", b'<meta property="og:title" content="Cotton top"><meta property="og:image" content="/top.png">'),
            TimeoutError(),
            TimeoutError(),
        ]
        self.assertEqual(self.client.post("/api/product", json={"url": url}).json(),
                         {"name": "Cotton top"})
        self.assertEqual(self.client.post("/api/product", json={"url": url}).status_code, 422)

    def test_reject_nonpublic_product(self):
        for url in ("https://127.0.0.1/private", "http://example.test/private", "https://[::1]/private",
                    "https://user@example.com/private", "https://example.com:8000/private"):
            r = self.client.post("/api/product", json={"url": url})
            self.assertEqual(r.status_code, 422)
            self.assertNotIn("private", r.text)


class NetworkTests(unittest.IsolatedAsyncioTestCase):
    async def test_mixed_resolution(self):
        answers = [(socket.AF_INET, 1, 6, "", (ip, 443)) for ip in ("1.1.1.1", "10.0.0.2")]
        with patch("asyncio.base_events.BaseEventLoop.getaddrinfo", AsyncMock(return_value=answers)):
            with self.assertRaises(ValueError):
                await public_address("example.test")

    @patch("backend.services.products.httpcore.AsyncConnectionPool")
    async def test_redirect_checked_before_second_request(self, pool):
        stream = MagicMock()
        pool.return_value.__aenter__.return_value.stream = stream
        stream.return_value.__aenter__.return_value = httpcore.Response(
            302, headers={"Location": "https://127.0.0.1/"})
        with self.assertRaises(ValueError):
            await fetch("https://1.1.1.1/")
        self.assertEqual(stream.call_count, 1)
