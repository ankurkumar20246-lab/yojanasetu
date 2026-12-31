"""Application settings for the optional YojanaSetu API.

Defaults are local-first: SQLite storage, mock adapters, and no external
services. Every value can be overridden through environment variables or a
``.env`` file at the repository root (or in the current working directory).
"""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_SQLITE_URL = "sqlite:///./yojanasetu.db"
DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]


class Settings(BaseSettings):
    """Runtime configuration loaded from the environment."""

    model_config = SettingsConfigDict(
        env_file=(str(REPO_ROOT / ".env"), ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "YojanaSetu"
    env: str = "development"
    mock_mode: bool = True
    use_sqlite: bool = True
    database_url: str = DEFAULT_SQLITE_URL
    redis_url: str = ""
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: list(DEFAULT_CORS_ORIGINS)
    )
    rate_limit_per_minute: int = Field(default=60, ge=1, le=100000)
    bhashini_user_id: str = ""
    bhashini_api_key: str = ""
    llm_provider: str = "mock"
    llm_api_key: str = ""
    llm_base_url: str = ""
    llm_model: str = ""
    sentry_dsn: str = ""
    admin_api_token: str = "dev-admin-token"
    admin_rules_dir: str = ""

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                return json.loads(stripped)
            return [item.strip() for item in stripped.split(",") if item.strip()]
        return value

    @property
    def database_uri(self) -> str:
        """Effective synchronous database URL.

        When ``USE_SQLITE`` is true, a SQLite URL (the default or an explicit
        override) is always used. PostgreSQL or another SQLAlchemy backend is
        only used when ``USE_SQLITE=false`` and ``DATABASE_URL`` is set.
        """

        if self.use_sqlite:
            if self.database_url.startswith("sqlite"):
                return self.database_url
            return DEFAULT_SQLITE_URL
        return self.database_url


@cache
def get_settings() -> Settings:
    """Return the cached application settings."""

    return Settings()
