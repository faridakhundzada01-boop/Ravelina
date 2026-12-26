FROM node:22-alpine AS frontend
WORKDIR /build
COPY package*.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt && useradd -m -u 1000 appuser
COPY backend ./backend
COPY src/salon/form.bin ./src/salon/form.bin
COPY deploy/hf-space/app.py ./space_app.py
COPY --from=frontend /build/dist ./dist
ENV HOME=/home/appuser TRYON_PROVIDER=local AVATAR_3D_PROVIDER=local
USER appuser
EXPOSE 7860
CMD ["uvicorn", "space_app:app", "--host", "0.0.0.0", "--port", "7860", "--no-access-log", "--limit-concurrency", "64"]
