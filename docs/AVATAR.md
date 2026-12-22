# Four-view reconstruction

Ravelina opens with an illustrative local fitting using the [bundled human mesh](ASSETS.md). Measurements and photo estimates update this model immediately. Only after four photos are present on a secure page does the browser check whether a separate opt-in export is available.

## Private setup

Use an access-controlled development or staging deployment. Review the provider agreement, account training settings, retention and processing region before accepting real photos. [Meshy's data policy](https://help.meshy.ai/en/articles/15724182-is-meshy-safe-and-private-data-and-training-faq) describes US storage and possible training use on non-enterprise plans. The public preview keeps reconstruction off. Protect paid endpoints with authenticated access and quotas before enabling on a public network.

Set `AVATAR_3D_PROVIDER=meshy` and `AVATAR_3D_API_KEY` in the server environment. Compose also reads the ignored project-root `.env`. A directly launched FastAPI process also reads `backend/.env`. Recreate the backend with `docker compose up -d --build --wait`. Use localhost or HTTPS. Never put the key in the browser, a Vite variable, a tracked file or a request URL.

In My design, upload four consistent, upright full-body views. Check the transfer consent and start reconstruction. A job may consume provider credits. The browser resizes the four views and the API re-encodes them without metadata. The optional face close-up stays in memory on the device. The [Meshy Multi-Image to 3D API](https://docs.meshy.ai/en/api/multi-image-to-3d) generates a textured asset. It does not guarantee facial likeness, measurements, a skeleton or garment fit.

## Lifecycle

- `POST /api/avatar/reconstruct` accepts multipart fields `front`, `back`, `left`, `right` and `consent=true`. It returns 202 and a random job capability. Treat it as a secret.
- Use the `X-Avatar-Job` header for `GET /api/avatar/status` (pending, ready, failed), `GET /api/avatar/model` (self-contained GLB) and `DELETE /api/avatar/reconstruct` (cancel or release). The API never returns the provider task ID, credentials or signed asset URL.
- One FastAPI worker holds up to four active jobs in memory. Polling times out after 15 minutes. Jobs expire after 20 minutes or on process restart. The browser releases the job after download. The server requests upstream deletion on completion, failure or cancellation. Network or process failures can prevent cleanup. Provider retention rules still apply.
- In Studio, Original displays the generated asset. Projection approximates a top on an upright, front-facing scan. The pose buttons use the local mannequin. Download the GLB before refresh. Raw photos, textures and models are memory-only. Only settings, approximate measurements and color estimates survive reload in the tab.

## Style and weather

The eleven A/B questions use 22 [local photographs](ASSETS.md). The sequence draws on [Tote](https://tote.fyi/tools/fashion-style-quiz) and [BuzzQuiz](https://www.buzzquiz.io/style-quiz). Weighted votes select one of five style profiles. The first choice breaks close ties. The profile affects material preferences and the palette sets the color reference used in illustrative scoring.

Eight occasion presets and an open description share the same local rules. Azerbaijani and English keywords select the event and adjust the advice for weather and setting. Unrecognized descriptions use everyday guidance. Only the broad dress code enters score requests. Without a forecast, Analysis offers explicit sample conditions.

Location is optional. Browser GPS requires a [secure context and permission](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition). The IP button independently requests an approximate location from [ipapi](https://ipapi.co/api/) in the browser. A VPN can change this result. GPS and IP coordinates are rounded to one decimal place before the weather request. City lookup remains available without either permission or IP lookup.
