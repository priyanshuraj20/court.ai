from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


def _find_env_file() -> str | None:
    local_env = Path(__file__).resolve().parents[2] / ".env"
    if local_env.exists():
        return str(local_env)
    root_env = Path(__file__).resolve().parents[4] / ".env"
    if root_env.exists():
        return str(root_env)
    return None


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_find_env_file(),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ai_service_port: int = 8000
    internal_service_token: str = ""
    gemini_api_key: str = ""
    gemini_llm_model: str = "gemini-3.5-flash-lite"
    gemini_embedding_model: str = "gemini-embedding-001"
    groq_api_key: str = ""
    groq_whisper_model: str = "whisper-large-v3-turbo"
    qdrant_url: str = ""
    qdrant_api_key: str = ""
    qdrant_collection: str = "court_ai_chunks"
    tesseract_cmd: str = ""
    max_compare_docs: int = 5
    max_graph_steps: int = 6


settings = Settings()
