"""Opt-in Meshy multi-view reconstruction. Only short-lived capabilities leave this API."""
import asyncio
import json
import re
import secrets
import struct
from dataclasses import dataclass
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, Form, Header, HTTPException, Response, UploadFile
from starlette.concurrency import run_in_threadpool

from backend.config import env
from backend.services.images import jpeg_data_url, open_rgb, read_image

router = APIRouter(prefix="/api/avatar")
TASKS = "https://api.meshy.ai/openapi/v1/multi-image-to-3d"
MAX_MODEL = 64 * 1024 * 1024
POLL_SECONDS = 5


@dataclass
class Job:
    state: str = "pending"
    progress: int = 0
    model: bytes | None = None
    worker: asyncio.Task | None = None


jobs: dict[str, Job] = {}


@router.get("/provider")
def provider():
    enabled = env("AVATAR_3D_PROVIDER") == "meshy" and bool(env("AVATAR_3D_API_KEY"))
    return {"configured": enabled, "provider": "Meshy" if enabled else None}


def authorization():
    return {"Authorization": "Bearer " + env("AVATAR_3D_API_KEY")}


def sanitize(data: bytes):
    image = open_rgb(data)
    image.thumbnail((1536, 1536))
    if min(image.size) < 32:
        raise HTTPException(422, "Image too small")
    image.info.clear()
    return jpeg_data_url(image)


def validate_glb(data: bytes):
    if len(data) < 20:
        raise ValueError
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", data)
    if (magic, version, size, kind) != (b"glTF", 2, len(data), b"JSON") or length > len(data)-20:
        raise ValueError
    doc = json.loads(data[20:20+length])
    if not doc.get("meshes") or not doc.get("buffers"):
        raise ValueError
    if any("uri" in item for group in ("buffers", "images") for item in doc.get(group, [])):
        raise ValueError  # Only self-contained assets, no secondary network requests.


async def download(client, url: str):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc != "assets.meshy.ai":
        raise ValueError
    # Never forward the provider credential to the signed asset host.
    async with client.stream("GET", url) as response:
        response.raise_for_status()
        data = bytearray()
        async for chunk in response.aiter_bytes(65536):
            if len(data) + len(chunk) > MAX_MODEL:
                raise ValueError
            data.extend(chunk)
    validate_glb(data)
    return bytes(data)


async def poll(job: Job, task: str):
    async with httpx.AsyncClient(timeout=30, follow_redirects=False) as client:
        try:
            async with asyncio.timeout(900):
                while True:
                    await asyncio.sleep(POLL_SECONDS)
                    try:
                        status = await client.get(task, headers=authorization())
                    except httpx.TransportError:
                        continue
                    if status.status_code == 429 or status.status_code >= 500:
                        continue
                    result = status.raise_for_status().json()
                    if result["status"] == "SUCCEEDED":
                        job.model = await download(client, result["model_urls"]["glb"])
                        job.state, job.progress = "ready", 100
                        return
                    if result["status"] not in {"PENDING", "IN_PROGRESS"}:
                        raise ValueError
                    job.progress = max(0, min(99, int(result.get("progress", 0))))
        except (TimeoutError, httpx.HTTPError, KeyError, TypeError, ValueError, AttributeError, RecursionError):
            job.state = "failed"
        finally:
            try:
                (await client.delete(task, headers=authorization(), timeout=8)).raise_for_status()
            except httpx.HTTPError:
                pass  # Best effort. Provider retention still applies.


@router.post("/reconstruct", status_code=202)
async def reconstruct(front: UploadFile, back: UploadFile, left: UploadFile, right: UploadFile,
                      consent: bool = Form(False)):
    if not provider()["configured"]:
        raise HTTPException(503, "External reconstruction is disabled")
    if not consent:
        raise HTTPException(403, "Explicit photo transfer consent required")
    token = secrets.token_urlsafe(32)
    if len(jobs) >= 4:
        raise HTTPException(429, "Reconstruction queue full")
    job = jobs[token] = Job()
    try:
        images = [await run_in_threadpool(sanitize, await read_image(view))
                  for view in (front, right, back, left)]
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(TASKS, headers=authorization(), json={
                "image_urls": images, "should_texture": True, "target_formats": ["glb"],
            })
            task_id = response.raise_for_status().json()["result"]
            if not re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", task_id):
                raise ValueError
        job.worker = asyncio.create_task(poll(job, f"{TASKS}/{task_id}"))
        asyncio.get_running_loop().call_later(1200, jobs.pop, token, None)
        return {"job": token}
    except (httpx.HTTPError, KeyError, ValueError, TypeError, OSError):
        raise HTTPException(502, "Reconstruction unavailable") from None
    finally:
        if job.worker is None:
            jobs.pop(token, None)


def find(token: str):
    if token not in jobs:
        raise HTTPException(404, "Unknown or expired job")
    return jobs[token]


@router.get("/status")
async def status(x_avatar_job: str = Header()):
    job = find(x_avatar_job)
    return {"state": job.state, "progress": job.progress}


@router.get("/model")
async def model(x_avatar_job: str = Header()):
    job = find(x_avatar_job)
    if not job.model:
        raise HTTPException(409, "Model not ready")
    return Response(job.model, media_type="model/gltf-binary",
                    headers={"Content-Disposition": 'attachment; filename="avatar.glb"'})


@router.delete("/reconstruct", status_code=204)
async def discard(x_avatar_job: str = Header()):
    job = find(x_avatar_job)
    jobs.pop(x_avatar_job)
    if job.worker and job.state == "pending":
        job.worker.cancel()
