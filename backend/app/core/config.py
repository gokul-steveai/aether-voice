from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEV_JWT_SECRET = "dev-insecure-secret-change-in-production"
_DEV_ADMIN_PASSWORD = "admin123"


class Settings(BaseSettings):
    APP_NAME: str = "Voice Agentic RAG"
    APP_ENV: str = "development"
    LOG_LEVEL: str = "INFO"

    DATABASE_URL: str = "sqlite+aiosqlite:///./data/app.db"
    SQLALCHEMY_ECHO: bool = False

    BACKEND_ORIGINS: str = ""

    UPLOAD_DIR: str = "./data/uploads"
    MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024  # 10 MB
    MAX_AUDIO_UPLOAD_BYTES: int = 25 * 1024 * 1024  # 25 MB

    STT_MODEL_NAME: str = "small"
    STT_LANGUAGE: str = "en"
    STT_BEAM_SIZE: int = 5
    TTS_VOICE: str = "en_US-lessac-medium"
    TTS_MODEL_DIR: str = "./data/tts_models"

    CHROMA_PERSIST_DIR: str = "./data/chroma_db"
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    CHUNK_SIZE: int = 1000
    CHUNK_OVERLAP: int = 200
    RAG_MIN_RELEVANCE_SCORE: float = 0.25

    GROQ_API_KEY: str | None = None
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    LLM_TIMEOUT_SECONDS: float = 30.0
    LLM_MAX_RETRIES: int = 2
    AGENT_RECURSION_LIMIT: int = 25
    MAX_HISTORY_MESSAGES: int = 20
    MAX_HISTORY_CHARS: int = 12000

    # Auth & RBAC Settings
    JWT_SECRET_KEY: str = _DEV_JWT_SECRET
    JWT_EXPIRE_MINUTES: int = 60
    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD: str = _DEV_ADMIN_PASSWORD
    WIDGET_SITE_KEY: str = "pub_site_dev"
    WIDGET_ALLOWED_ORIGINS: str = ""
    RATE_LIMIT_CHAT_PER_MINUTE: int = 30
    TRUST_PROXY_HEADERS: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @model_validator(mode="after")
    def _validate_production_secrets(self) -> "Settings":
        if self.APP_ENV.lower() == "production":
            if self.JWT_SECRET_KEY == _DEV_JWT_SECRET or len(self.JWT_SECRET_KEY) < 32:
                raise ValueError(
                    "Production requires a strong JWT_SECRET_KEY (at least 32 chars)"
                )
            if self.ADMIN_PASSWORD == _DEV_ADMIN_PASSWORD:
                raise ValueError(
                    "Production requires overriding the default ADMIN_PASSWORD"
                )
        return self

    @property
    def cors_origins(self) -> list[str]:
        if self.BACKEND_ORIGINS:
            return [
                origin.strip()
                for origin in self.BACKEND_ORIGINS.split(",")
                if origin.strip()
            ]
        return [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5500",
            "http://127.0.0.1:5500",
            "http://localhost:8000",
            "http://127.0.0.1:8000",
        ]


settings = Settings()
