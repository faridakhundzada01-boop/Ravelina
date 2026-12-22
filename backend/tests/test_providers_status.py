import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from backend.main import app
from backend.services import pipeline, space_worker


class ProviderConfigurationTests(unittest.TestCase):
    @patch.dict(os.environ, {"HF_TOKEN": "token-secret", "FASHN_API_KEY": "fashn-secret",
                             "AVATAR_3D_API_KEY": "avatar-secret", "TRYON_API_URL": "https://example.test",
                             "TRYON_API_KEY": "http-secret"}, clear=True)
    def test_status_only_reports_configuration_flags(self):
        with TestClient(app) as client:
            result = client.get("/api/providers/status")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json(), {"hf_token_configured": True, "fashn_key_configured": True,
                                         "avatar_3d_key_configured": True, "tryon_http_configured": True})
        self.assertNotIn("secret", result.text)
        self.assertEqual(result.headers["cache-control"], "no-store")

    @patch.dict(os.environ, {}, clear=True)
    def test_absent_credentials_are_false(self):
        with TestClient(app) as client:
            flags = client.get("/api/providers/status").json()
        self.assertEqual(set(flags.values()), {False})

    def test_token_is_passed_to_subprocess_environment_only(self):
        for token in ("private-token", ""):
            with self.subTest(token=bool(token)), patch.dict(os.environ, {"HF_TOKEN": token}, clear=True), \
                 patch("backend.services.pipeline.subprocess.run") as run, \
                 patch("backend.services.pipeline.clean", return_value="preview"):
                def execute(args, **kwargs):
                    self.assertNotIn("private-token", str(args))
                    self.assertEqual(kwargs["env"].get("HF_TOKEN"), token or None)
                    Path(kwargs["cwd"], "result.jpg").write_bytes(b"test")
                    return MagicMock(returncode=0)
                run.side_effect = execute
                self.assertEqual(pipeline.space("idm", "data:,YQ==", "data:,Yg==", "top"), "preview")

    def test_worker_passes_optional_token_to_gradio_client(self):
        for token in ("private-token", ""):
            with self.subTest(token=bool(token)), tempfile.TemporaryDirectory() as folder, \
                 patch.dict(os.environ, {"HF_TOKEN": token}, clear=True), \
                 patch("backend.services.space_worker.Client") as client, \
                 patch("backend.services.space_worker.handle_file", return_value="file"), \
                 patch("backend.services.space_worker.Path.cwd", return_value=Path(folder)):
                output = Path(folder, "output.jpg")
                output.write_bytes(b"image")
                client.return_value.predict.return_value = (str(output), None)
                space_worker.run("example/space", "top")
                self.assertEqual(client.call_args.kwargs["token"], token or None)
                self.assertTrue(Path(folder, "result.jpg").exists())
