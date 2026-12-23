"""Environment-driven application configuration for TraceCV."""

from __future__ import annotations

import os
from dataclasses import dataclass

from pathlib import Path

try:
    from dotenv import load_dotenv

    # Always locate backend/.env even when uvicorn is launched from the repo root.
    _BACKEND_ENV = Path(__file__).resolve().parent.parent / ".env"
    load_dotenv(dotenv_path=_BACKEND_ENV)
    load_dotenv()
except ImportError:
    # python-dotenv is optional when running minimal stdlib tests
    pass


def _parse_origins(raw: str) -> list[str]:
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def _parse_bool(raw: str, *, default: bool = True) -> bool:
    normalized = raw.strip().lower()
    if normalized in ("1", "true", "yes", "on"):
        return True
    if normalized in ("0", "false", "no", "off"):
        return False
    return default


@dataclass(frozen=True)
class Settings:
    """Runtime settings loaded strictly from environment variables."""

    app_name: str = "TraceCV Screening API"
    api_version: str = "1.1.0"
    ollama_base_url: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
    ollama_model: str = os.getenv("OLLAMA_MODEL", "qwen2.5:3b").strip()
    ollama_timeout_seconds: float = float(os.getenv("OLLAMA_TIMEOUT_SECONDS", "180"))
    ollama_keep_alive: str = os.getenv("OLLAMA_KEEP_ALIVE", "15m").strip() or "15m"
    ollama_structured_output: bool = _parse_bool(
        os.getenv("OLLAMA_STRUCTURED_OUTPUT", "true"), default=True
    )
    max_validation_retries: int = max(0, min(1, int(os.getenv("MAX_VALIDATION_RETRIES", "1"))))
    max_upload_size_mb: int = max(1, int(os.getenv("MAX_UPLOAD_SIZE_MB", "10")))
    max_batch_resumes: int = max(1, min(25, int(os.getenv("MAX_BATCH_RESUMES", "10"))))
    batch_concurrency: int = max(1, min(4, int(os.getenv("BATCH_CONCURRENCY", "1"))))
    ranking_required_weight: float = max(0.0, min(1.0, float(os.getenv("RANKING_REQUIRED_WEIGHT", "0.70"))))
    ranking_preferred_weight: float = max(0.0, min(1.0, float(os.getenv("RANKING_PREFERRED_WEIGHT", "0.30"))))
    cors_origins: tuple[str, ...] = tuple(
        _parse_origins(
            os.getenv(
                "CORS_ORIGINS",
                "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
            )
        )
    )

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024


def get_settings() -> Settings:
    """Return a fresh Settings snapshot reflecting current environment variables."""
    return Settings(
        ollama_base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/"),
        ollama_model=os.getenv("OLLAMA_MODEL", "qwen2.5:3b").strip(),
        ollama_timeout_seconds=float(os.getenv("OLLAMA_TIMEOUT_SECONDS", "180")),
        ollama_keep_alive=os.getenv("OLLAMA_KEEP_ALIVE", "15m").strip() or "15m",
        ollama_structured_output=_parse_bool(
            os.getenv("OLLAMA_STRUCTURED_OUTPUT", "true"), default=True
        ),
        max_validation_retries=max(0, min(1, int(os.getenv("MAX_VALIDATION_RETRIES", "1")))),
        max_upload_size_mb=max(1, int(os.getenv("MAX_UPLOAD_SIZE_MB", "10"))),
        max_batch_resumes=max(1, min(25, int(os.getenv("MAX_BATCH_RESUMES", "10")))),
        batch_concurrency=max(1, min(4, int(os.getenv("BATCH_CONCURRENCY", "1")))),
        ranking_required_weight=max(0.0, min(1.0, float(os.getenv("RANKING_REQUIRED_WEIGHT", "0.70")))),
        ranking_preferred_weight=max(0.0, min(1.0, float(os.getenv("RANKING_PREFERRED_WEIGHT", "0.30")))),
        cors_origins=tuple(
            _parse_origins(
                os.getenv(
                    "CORS_ORIGINS",
                    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
                )
            )
        ),
    )
