import os
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    AI_SERVICE_PORT: int = int(os.getenv("AI_SERVICE_PORT", "8000"))
    AI_SERVICE_SECRET: str = os.getenv(
        "AI_SERVICE_SECRET", "internal_shared_secret_between_backend_and_ai"
    )
    EMBEDDING_MODEL_NAME: str = os.getenv(
        "EMBEDDING_MODEL_NAME", "sentence-transformers/all-MiniLM-L6-v2"
    )
    LOCAL_MODEL_PATH: str = os.getenv("LOCAL_MODEL_PATH", "")
    MODEL_CACHE_DIR: str = os.getenv("MODEL_CACHE_DIR", "")
    MAX_DOCUMENT_SIZE: int = int(os.getenv("MAX_DOCUMENT_SIZE", "10485760"))
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
