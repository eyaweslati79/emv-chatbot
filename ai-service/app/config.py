from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central configuration, populated from environment variables (or a .env file).

    Every field can be overridden with an env var of the same name (case-insensitive),
    e.g. QDRANT_URL, EMBEDDING_MODEL_NAME, LLM_PROVIDER.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    qdrant_url: str = "http://localhost:6333"
    qdrant_collection: str = "emv_documents"

    embedding_model_name: str = "paraphrase-multilingual-MiniLM-L12-v2"
    embedding_dim: int = 384

    llm_provider: str = "extractive"  # "extractive" (default, no external LLM) | "openai"
    openai_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"

    chunk_size: int = 1000
    chunk_overlap: int = 180
    min_score_threshold: float = 0.35

    cors_allowed_origins: str = "http://localhost:4200,http://localhost:8080"


@lru_cache
def get_settings() -> Settings:
    return Settings()
