from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # App
    app_env: str = "development"
    log_level: str = "info"
    secret_key: str = "change_me_to_a_random_64_char_hex_string"

    # Database
    database_url: str = "postgresql+asyncpg://user:password@localhost:5432/arguewell"

    # Redis
    redis_url: str = "redis://localhost:6379"

    # ML
    gemini_api_key: str = ""
    model_path: str = "./models"
    device: str = "cpu"

    # CORS
    allowed_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # Cache TTL (seconds)
    cache_ttl: int = 3600

    # WandB (optional)
    wandb_api_key: str = ""
    wandb_project: str = "arguewell"


@lru_cache
def get_settings() -> Settings:
    return Settings()
