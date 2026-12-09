"""
Application configuration loaded from environment variables / .env file.
"""
from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DB_HOST: str = "localhost"
    DB_PORT: int = 3306
    DB_USER: str = "root"
    DB_PASSWORD: str = "changeme"
    DB_NAME: str = "fraudguard"

    # When true (or when MySQL is unreachable), falls back to a local SQLite file.
    USE_SQLITE_FALLBACK: bool = True

    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    FRAUD_THRESHOLD: float = 0.75
    REVIEW_THRESHOLD: float = 0.5

    MODEL_TYPE: str = "gcn"  # "gcn" or "gat"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def mysql_url(self) -> str:
        return (
            f"mysql+pymysql://{self.DB_USER}:{self.DB_PASSWORD}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
        )

    @property
    def sqlite_url(self) -> str:
        return "sqlite:///./fraudguard.db"


@lru_cache
def get_settings() -> Settings:
    return Settings()
