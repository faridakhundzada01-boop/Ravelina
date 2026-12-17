import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))


def env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


def cors_origins() -> list[str]:
    return [s.strip() for s in env(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",") if s.strip()]
