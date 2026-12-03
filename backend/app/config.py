"""Application configuration and environment loading."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BACKEND_DIR / ".env"

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
DEFAULT_CORS_ORIGINS = ("http://localhost:5173",)
DEFAULT_GEMINI_TIMEOUT_SECONDS = 15.0


def parse_cors_origins(raw: str | None) -> tuple[str, ...]:
    """Parse a comma-separated CORS_ORIGINS string into explicit origin strings."""
    if not raw:
        return DEFAULT_CORS_ORIGINS
    origins = tuple(
        origin.strip().rstrip("/")
        for origin in raw.split(",")
        if origin.strip() and origin.strip() != "*"
    )
    return origins or DEFAULT_CORS_ORIGINS


def _parse_timeout(raw: str | None) -> float:
    """Parse GEMINI_TIMEOUT_SECONDS safely, falling back to the default."""
    if not raw or not raw.strip():
        return DEFAULT_GEMINI_TIMEOUT_SECONDS
    try:
        value = float(raw.strip())
    except ValueError:
        return DEFAULT_GEMINI_TIMEOUT_SECONDS
    return value if value > 0 else DEFAULT_GEMINI_TIMEOUT_SECONDS


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the Launchboard API."""

    gemini_api_key: str | None
    gemini_model: str
    cors_origins: tuple[str, ...]
    gemini_timeout_seconds: float
    max_request_bytes: int = 128 * 1024


def load_settings(*, load_env_file: bool = True) -> Settings:
    """Load settings from process environment, falling back to backend/.env."""
    if load_env_file and ENV_FILE.is_file():
        # override=False ensures deployment environment variables always win.
        load_dotenv(dotenv_path=ENV_FILE, override=False)

    api_key = os.getenv("GEMINI_API_KEY", "").strip() or None
    model = os.getenv("GEMINI_MODEL", "").strip() or DEFAULT_GEMINI_MODEL
    cors_origins = parse_cors_origins(os.getenv("CORS_ORIGINS"))
    timeout_seconds = _parse_timeout(os.getenv("GEMINI_TIMEOUT_SECONDS"))

    return Settings(
        gemini_api_key=api_key,
        gemini_model=model,
        cors_origins=cors_origins,
        gemini_timeout_seconds=timeout_seconds,
    )
