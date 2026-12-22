"""Serve the pitch frontend and the existing API from a single origin."""
import os
from pathlib import Path

from fastapi import HTTPException, Request
from fastapi.responses import FileResponse

from backend.main import app

ROOT = Path(os.environ.get("RAVELINA_STATIC_ROOT", Path(__file__).resolve().parent / "dist")).resolve()


@app.get("/{path:path}", include_in_schema=False)
async def frontend(path: str, request: Request):
    if path == "api" or path.startswith("api/"):
        raise HTTPException(404, "Not found")
    candidate = (ROOT / path).resolve()
    if not candidate.is_relative_to(ROOT):
        raise HTTPException(404, "Not found")
    if candidate.is_file():
        return FileResponse(candidate)
    if not path or ("." not in Path(path).name and "text/html" in request.headers.get("accept", "")):
        return FileResponse(ROOT / "index.html")
    raise HTTPException(404, "Not found")
