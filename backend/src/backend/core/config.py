from __future__ import annotations

from pathlib import Path

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/src/backend/core/config.py -> backend/
PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    # Runtime
    app_env: str = "development"
    log_level: str = "INFO"

    # LiveKit
    livekit_url: str
    livekit_api_key: str
    livekit_api_secret: str
    livekit_agent_name: str = "speakeasy"

    # AI providers (required by agent worker, optional for API server)
    groq_api_key: str = ""
    groq_llm_model: str = "openai/gpt-oss-20b"
    cartesia_api_key: str = ""
    cartesia_voice_id: str = ""
    cartesia_model: str = "sonic-3"

    # Agent tuning
    user_timezone: str = "UTC"
    vad_min_silence: float = 0.25
    memory_max_messages: int = 20

    # Database
    database_url: str
    db_echo: bool = False
    # Remote PostgreSQL always uses TLS when true below. Set this to true to
    # also verify the provider certificate chain (Supabase poolers may present
    # a self-signed chain, which fails verification on some networks).
    db_ssl_verify: bool = False

    # HTTP / security
    cors_origins: str = "http://localhost:5173"
    allowed_hosts: str = "*"
    rate_limit_per_minute: int = 60
    max_request_body_bytes: int = 1_000_000
    enable_docs: bool = True
    trust_proxy_headers: bool = False

    model_config = SettingsConfigDict(
        env_file=(PROJECT_ROOT / ".env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @field_validator("rate_limit_per_minute")
    @classmethod
    def _positive_rate_limit(cls, value: int) -> int:
        if value < 1:
            raise ValueError("RATE_LIMIT_PER_MINUTE must be at least 1")
        return value

    @field_validator("max_request_body_bytes")
    @classmethod
    def _positive_body_limit(cls, value: int) -> int:
        if value < 1:
            raise ValueError("MAX_REQUEST_BODY_BYTES must be at least 1")
        return value

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        if not origins:
            return [] if self.is_production else ["http://localhost:5173"]
        return origins

    @property
    def allowed_host_list(self) -> list[str]:
        hosts = [host.strip() for host in self.allowed_hosts.split(",") if host.strip()]
        return hosts or ["*"]

    @model_validator(mode="after")
    def _validate_production_settings(self) -> "Settings":
        if not self.is_production:
            return self

        if "*" in self.cors_origin_list:
            raise ValueError("CORS_ORIGINS cannot contain '*' in production")
        if self.cors_origins and self.cors_origins != "http://localhost:5173":
            if any("localhost" in origin or "127.0.0.1" in origin for origin in self.cors_origin_list):
                raise ValueError("CORS_ORIGINS cannot point at localhost in production")
        elif self.cors_origins == "http://localhost:5173":
            # Default dev origin left unset in production; safe for background workers
            self.cors_origins = ""
        if len(self.livekit_api_secret) < 32:
            raise ValueError("LIVEKIT_API_SECRET must be at least 32 characters in production")
        if self.enable_docs:
            # Docs are convenient in development but expose the full API surface.
            self.enable_docs = False
        return self


settings = Settings()
