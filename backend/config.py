import os
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))


def env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


def cors_origins() -> list[str]:
    origins = [s.strip() for s in env(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",") if s.strip()]
    for origin in origins:
        url = urlsplit(origin)
        if url.scheme not in {"http", "https"} or not url.hostname or "*" in origin or any(
            (url.username, url.password, url.path, url.query, url.fragment)
        ):
            raise ValueError("CORS_ORIGINS must contain exact HTTP(S) origins")
    return origins
