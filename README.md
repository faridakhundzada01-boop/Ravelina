# Farelina

Virtual styling studio for Azerbaijan and Turkey. React/Vite provides the studio and insights views. FastAPI exposes try-on, scoring, recommendations and a 3D provider adapter.

## Browser demo and offline HTML

[Open the Ravelina demo](https://faridakhundzada01-boop.github.io/Ravelina/) on a phone or desktop. This is a browser-only preview.

[Download Ravelina-static.html](docs/Ravelina-static.html) using GitHub's **Download raw file** button, then open it in your browser. The HTML includes its images, fonts and scripts. Account sign-in, live weather and product-link imports require the server.

See [asset credits and licenses](docs/ASSETS.md) for the materials included in the preview.

## Local development

Install Node.js 22+ and Python 3.11+. In PowerShell, start the backend from the repository root.

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
Copy-Item backend/.env.example backend/.env
backend/.venv/Scripts/python.exe -m uvicorn backend.main:app --reload --port 8000
```

In a second terminal run the frontend.

```powershell
npm install
npm run dev
```

Open http://localhost:5173. API documentation is at http://localhost:8000/docs.

## Docker

```powershell
docker compose up --build
```

Open http://localhost:8080. Stop with `docker compose down`.

For the dev-to-main workflow, PowerShell verification and launch decisions, see [Development and release](docs/RELEASE.md).

## Verification

```powershell
npm run build
backend/.venv/Scripts/python.exe -m unittest discover -s backend/tests -v
node scripts/smoke-test.mjs
```

If npm is unavailable, run `node scripts/preview-server.mjs` and open http://127.0.0.1:5174. This dependency-free preview runs entirely in the browser.

## API and providers

See [four-view avatar setup and privacy](docs/AVATAR.md) for the optional Meshy integration. Studio uses `/api/avatar/provider`, `/api/avatar/reconstruct`, `/api/avatar/status` and `/api/avatar/model`. The single-image `/api/three-d` adapter remains available for compatibility.

- `GET /health` returns service status.
- `POST /api/tryon` accepts multipart `body` and `clothing` images plus `country`, `language`, `occasion`, `weather`, `age`, `garment_type` and `reference_color`. It returns a JPEG data URL, scores and fit notes.
- `POST /api/score` accepts JSON with the same context and `garment_color` and returns heuristic scores.
- `GET /api/recommendations` accepts `language`, `country`, `occasion` and `weather` query parameters.
- `POST /api/three-d` accepts a multipart `image` and returns a GLB file.

Without explicit transfer consent the studio renders locally. The MakeHuman rig uses body measurements, with an optional morph-target GLB download from `/api/three-d` (profile form field). The legacy image-only request still produces a proxy. Chart entries are finished garment measurements in cm. Missing rows use sample grading. Fit and style scores are illustrative.

Optional `HF_TOKEN` authenticates calls to the configured Hugging Face Spaces. Keep it in `backend/.env` for a local backend. For Compose, load that file with `docker compose --env-file backend/.env up --build`, or provide the variable through your secret manager. `GET /api/providers/status` reports boolean configuration flags only. A true flag does not verify the credential or provider availability.

`TRYON_PROVIDER=auto` offers [IDM-VTON](https://huggingface.co/spaces/yisol/IDM-VTON/blob/main/app.py), then [Nymbo’s IDM-VTON mirror](https://huggingface.co/spaces/Nymbo/Virtual-Try-On/blob/main/app.py), then optional [FASHN](https://docs.fashn.ai/api-reference/tryon-v1-6) with `FASHN_API_KEY`, then local compositing. Set `gradio`, `fashn`, `http` or `local` to restrict the chain. Override `TRYON_SPACE` and `TRYON_MIRROR` with compatible deployments. Public demos have variable availability, license restrictions and no guaranteed deletion. Review each host before production use. Only send photos cleared for those services. FASHN requests use base64 input and output, may consume credits and allow temporary output retention. Only generated previews are cached in process for 90 seconds. Optional Playwright Chromium can hydrate inline product markup with page network requests blocked.

Quiz references include [Vogue on texture and accessories](https://www.vogue.com/article/more-pieces-more-possibilities-how-to-merchandise-maximalism) and [GQ on contemporary menswear](https://www.gq.com/story/the-style-trends-that-will-define-2026-according-to-experts). The voting weights are editorial choices.

To connect an operator-controlled service, set `TRYON_PROVIDER=http`, `TRYON_API_URL` and `TRYON_API_KEY` in `backend/.env`. The adapter sends bearer authentication, multipart `body` and `clothing`, and JSON-encoded `context` as a form field. The service must return JPEG, PNG or WebP image bytes. For 3D, set `THREED_PROVIDER=http`, `THREED_API_URL` and `THREED_API_KEY`. This adapter sends multipart `image` and expects GLB bytes. For Docker, supply these variables to the backend service through your deployment's secret management.

Uploads are limited to 5 MiB per image, JPEG/PNG/WebP, and 16 megapixels. Temporary files are closed after each request. External providers receive images when enabled. Before public deployment, add authentication, rate limiting, HTTPS, provider retention controls and monitoring. Set `CORS_ORIGINS` to the allowed browser origins.

### Pitch deployment

The Render Blueprint keeps auto-deploy disabled and starts external inference in local mode. Render does not support variable interpolation in static-site rewrite destinations, and assigns the API hostname during setup. After provisioning, edit the static site's `/api/*` and `/health` rewrite destinations in Render and replace `https://backend.invalid` with the actual API service URL. Verify `/health` and `/api/providers/status` through the static site before using the demo. The reserved `.invalid` placeholder prevents accidental photo transfers to an unrelated host. The existing Nginx rate limits are not applied by Render's static-site proxy, so protect paid endpoints before enabling external inference.

After the HTTPS demo is live, run `python -m pip install "qrcode[pil]"` and `python scripts/make_qr.py https://YOUR-DEMO.onrender.com` to create `ravelina-qr.png`.
