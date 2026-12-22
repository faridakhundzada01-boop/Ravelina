import asyncio
import base64
import io
import json
import os
import time
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app
from backend.services import avatar
from backend.services.three_d_provider import LocalThreeDProvider


class ReconstructionTests(unittest.TestCase):
    def setUp(self):
        self.client = self.enterContext(TestClient(app))
        self.enterContext(patch.dict(os.environ, AVATAR_3D_PROVIDER="meshy", AVATAR_3D_API_KEY="fixture"))
        self.enterContext(patch.object(avatar, "POLL_SECONDS", .02))
        photo = io.BytesIO()
        Image.new("RGB", (64, 90), "navy").save(photo, "JPEG", comment=b"private")
        self.files = {angle: ("private.jpg", photo.getvalue(), "image/jpeg")
                      for angle in ("front", "back", "left", "right")}
        self.asset = asyncio.run(LocalThreeDProvider().generate(photo.getvalue()))
        self.calls = []
        self.url = "https://assets.meshy.ai/image.glb?signature=private"
        self.states = ["IN_PROGRESS", "SUCCEEDED"]
        client = httpx.AsyncClient

        def handle(request):
            self.calls.append(request)
            if request.method == "POST":
                return httpx.Response(202, json={"result": "remote-id"})
            if request.method == "DELETE":
                return httpx.Response(204)
            if request.url.host == "assets.meshy.ai":
                return httpx.Response(200, content=self.asset)
            return httpx.Response(200, json={"status": self.states.pop(0), "progress": 50,
                                            "model_urls": {"glb": self.url}})

        self.enterContext(patch.object(httpx, "AsyncClient", lambda **kw:
                                       client(transport=httpx.MockTransport(handle), **kw)))
        self.addCleanup(avatar.jobs.clear)

    def submit(self):
        result = self.client.post("/api/avatar/reconstruct", files=self.files, data={"consent": "true"})
        self.assertEqual(result.status_code, 202)
        self.assertNotIn("remote-id", result.text)
        return {"X-Avatar-Job": result.json()["job"]}

    def wait(self, headers):
        for _ in range(100):
            result = self.client.get("/api/avatar/status", headers=headers)
            self.assertNotIn("private", result.text)
            if result.json()["state"] != "pending":
                return result.json()["state"]
            time.sleep(.01)
        self.fail("Job did not finish")

    def test_configuration_consent_and_images(self):
        path = "/api/avatar/reconstruct"
        with patch.dict(os.environ, AVATAR_3D_API_KEY=""):
            self.assertFalse(self.client.get("/api/avatar/provider").json()["configured"])
            self.assertEqual(self.client.post(path, files=self.files).status_code, 503)
        self.assertTrue(self.client.get("/api/avatar/provider").json()["configured"])
        self.assertEqual(self.client.post(path, files=self.files).status_code, 403)
        self.files["back"] = ("private", b"invalid", "image/jpeg")
        self.assertEqual(self.client.post(path, files=self.files, data={"consent": "true"}).status_code, 400)
        self.files.pop("back")
        self.assertEqual(self.client.post(path, files=self.files, data={"consent": "true"}).status_code, 422)
        self.assertFalse(self.calls or avatar.jobs)

    def test_four_views_to_ephemeral_glb(self):
        headers = self.submit()
        views = json.loads(self.calls[0].content)["image_urls"]
        self.assertEqual(len(views), 4)
        self.assertTrue(all(x.startswith("data:image/jpeg;base64,") for x in views))
        self.assertNotIn(b"private", base64.b64decode(views[0].split(",")[1]))
        self.assertEqual(self.client.get("/api/avatar/status", headers={"X-Avatar-Job": "other"}).status_code, 404)
        self.assertEqual(self.wait(headers), "ready")
        result = self.client.get("/api/avatar/model", headers=headers)
        self.assertEqual(result.content, self.asset)
        self.assertEqual(result.headers["cache-control"], "no-store")
        self.assertEqual(result.headers["content-type"], "model/gltf-binary")
        self.assertNotIn("authorization", self.calls[-2].headers)
        self.assertEqual(self.calls[-1].method, "DELETE")
        self.assertEqual(self.client.delete("/api/avatar/reconstruct", headers=headers).status_code, 204)
        self.assertEqual(self.client.get("/api/avatar/model", headers=headers).status_code, 404)

    def test_failed_expired_or_untrusted_asset(self):
        for scenario in ("failed", "origin", "invalid"):
            self.states = ["FAILED" if scenario == "failed" else "SUCCEEDED"]
            if scenario == "origin":
                self.url = "https://example.test/private"
            if scenario == "invalid":
                self.url, self.asset = "https://assets.meshy.ai/private", b"glTF"
            headers = self.submit()
            self.assertEqual(self.wait(headers), "failed")
            self.assertEqual(self.client.get("/api/avatar/model", headers=headers).status_code, 409)
        self.assertNotIn("example.test", {request.url.host for request in self.calls})

    def test_profile_changes_style_score(self):
        def score(style):
            return self.client.post("/api/score", json={"style": style, "material": 4, "undertone": "cool"})
        self.assertGreater(score(4).json()["style_score"], score(1).json()["style_score"])
        self.assertEqual(score(11).status_code, 422)
