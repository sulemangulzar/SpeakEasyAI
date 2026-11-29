from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/src/backend/core/config.py -> backend/
PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    livekit_url: str
    livekit_api_key: str
    livekit_api_secret: str
    groq_api_key: str
    backend_api_url: str
    backend_internal_api_key: str
    groq_llm_model: str = "qwen/qwen3.8-27b"
    cartesia_api_key: str
    cartesia_voice_id: str
    cartesia_model: str = "sonic-3"
    user_timezone: str = "UTC"
    vad_min_silence: float = 0.25
    database_url : str
    db_echo : bool =  False
    cors_origin_list : list = ["http://localhost:3000",
      "http://localhost:5173"]

    model_config = SettingsConfigDict(
        env_file=(PROJECT_ROOT / ".env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
