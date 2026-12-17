# Farelina architecture

Farelina is a React/Vite virtual styling studio with a FastAPI service. The browser sends images only when the user requests a try-on. The service validates uploads and closes temporary upload files after processing.

## Services

- The studio calls the try-on, scoring and recommendation endpoints. It retains a local preview when the API is unavailable.
- Provider interfaces isolate virtual try-on and image-to-3D implementations from API routes. Local providers work without credentials and provide illustrative previews and heuristic scores.
- External providers can be enabled through server configuration. Their privacy terms and output quality must be reviewed before production use.

## Boundaries

Images are not persisted by the local service. External inference can transmit images to the configured provider. Deployment requires HTTPS, authentication, rate limiting and a reviewed retention policy.
