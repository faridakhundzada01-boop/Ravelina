import asyncio
import base64
import hashlib
import io
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import httpx
from PIL import Image
from starlette.concurrency import run_in_threadpool

from backend.config import env
from backend.services.images import jpeg_data_url, open_rgb, MAX_PIXELS
from backend.services.tryon_provider import HttpTryOnProvider, LocalTryOnProvider

cache = {}
slots = asyncio.Semaphore(3)


def chain():
    mode = env("TRYON_PROVIDER", "auto")
    if mode == "http":
        return ["http"] if env("TRYON_API_URL") and env("TRYON_API_KEY") else []
    names = ["idm", "mirror"] if mode in ("auto", "gradio") else []
    if mode in ("auto", "fashn") and env("FASHN_API_KEY"):
        names.append("fashn")
    return names


def clean(data):
    with Image.open(io.BytesIO(data)) as image:
        if image.width * image.height > MAX_PIXELS:
            raise ValueError()
    image = open_rgb(data)
    image.thumbnail((1536, 1536))
    return jpeg_data_url(image)


def space(name, body, item, category):
    source = env("TRYON_SPACE", "yisol/IDM-VTON") if name == "idm" else env("TRYON_MIRROR", "Nymbo/Virtual-Try-On")
    with tempfile.TemporaryDirectory() as folder:
        for filename, image in (("body.jpg", body), ("item.jpg", item)):
            Path(folder, filename).write_bytes(base64.b64decode(image.split(",")[1]))
        settings = {k: os.environ[k] for k in ("PATH", "SYSTEMROOT", "LANG") if k in os.environ}
        settings.update(HOME=folder, HF_HOME=folder, GRADIO_TEMP_DIR=folder, TMPDIR=folder,
                        TEMP=folder, TMP=folder, HF_HUB_DISABLE_TELEMETRY="1")
        result = subprocess.run([sys.executable, str(Path(__file__).with_name("space_worker.py").resolve()),
                                 source, category], cwd=folder, env=settings, timeout=16,
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if result.returncode == 2:
            return None
        return clean(Path(folder, "result.jpg").read_bytes())


async def fashn(body, item, category):
    async with httpx.AsyncClient(base_url="https://api.fashn.ai/v1/", timeout=8,
                                 headers={"Authorization": "Bearer " + env("FASHN_API_KEY")}) as client:
        response = await client.post("run", json={"model_name": "tryon-v1.6", "inputs": {
            "model_image": body, "garment_image": item, "return_base64": True,
            "category": "one-pieces" if category == "dress" else "tops"}})
        task = response.raise_for_status().json()["id"]
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", task):
            return None
        for _ in range(10):
            await asyncio.sleep(1.5)
            status = (await client.get("status/" + task)).raise_for_status().json()
            if status["status"] == "completed":
                return clean(base64.b64decode(status["output"][0].split(",")[-1], validate=True))
            if status["status"] == "failed":
                return None


async def preview(body, item, request, context, consent):
    names = chain() if consent else []
    loop = asyncio.get_running_loop()
    key = (tuple(names), hashlib.sha256(body).digest(), hashlib.sha256(item).digest(),
           request.garment_type, request.size)
    if key in cache:
        return cache[key]
    if names and not slots.locked():
        async with slots:
            person, garment = clean(body), clean(item)
            deadline = loop.time() + 53
            for name in names:
                for attempt in range(3):
                    if deadline - loop.time() < 17 or (attempt and deadline - loop.time() < 34):
                        break
                    try:
                        async with asyncio.timeout(17):
                            if name == "http":
                                result = await HttpTryOnProvider().preview(
                                    base64.b64decode(person.split(",")[1]), base64.b64decode(garment.split(",")[1]), context)
                            elif name == "fashn":
                                result = await fashn(person, garment, request.garment_type)
                            else:
                                result = await run_in_threadpool(space, name, person, garment, request.garment_type)
                        if result:
                            return remember(loop, key, (name, result))
                        break
                    except Exception as error:
                        # Never log SDK payloads or resubmit an ambiguous paid job.
                        if name in ("http", "fashn") or isinstance(error, (TimeoutError, subprocess.TimeoutExpired)):
                            break
                        if attempt < 2:
                            await asyncio.sleep(.4 * 2**attempt)
    local = LocalTryOnProvider()
    result = (local.name, await local.preview(body, item, context))
    return result if names else remember(loop, key, result)


def remember(loop, key, value):
    if len(cache) >= 16:
        cache.pop(next(iter(cache)))
    cache[key] = value
    identity = id(value)

    def expire():
        if id(cache.get(key)) == identity:
            cache.pop(key)
    loop.call_later(90, expire)
    return value
