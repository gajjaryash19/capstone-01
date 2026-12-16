from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CLV Customer Intelligence API"
    app_version: str = "0.1.0"
    app_description: str = "API for customer lifetime value prediction and customer analytics"

    cors_origins: str = "http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173"

    # Configure DATABASE_URL in the environment or root .env file.
    database_url: str = Field(min_length=1, repr=False)
    db_echo: bool = False
    db_pool_size: int = Field(default=5, ge=1, le=50)
    db_max_overflow: int = Field(default=10, ge=0, le=100)
    db_pool_recycle: int = Field(default=1800, ge=60)
    db_pool_timeout: int = Field(default=10, ge=1)
    db_connect_timeout: int = Field(default=5, ge=1)
    environment: str = "development"

    # Supabase metadata & JWT verification settings
    supabase_url: str | None = Field(
        default=None,
        validation_alias=AliasChoices("supabase_url", "vite_supabase_url"),
    )
    supabase_key: str | None = Field(
        default=None,
        repr=False,
        validation_alias=AliasChoices(
            "supabase_key",
            "vite_supabase_publishable_key",
            "supabase_publishable_key",
            "vite_supabase_anon_key",
            "supabase_anon_key",
        ),
    )
    supabase_jwt_secret: str | None = Field(
        default=None,
        repr=False,
        validation_alias=AliasChoices("supabase_jwt_secret"),
    )
    supabase_jwt_audience: str = "authenticated"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def supabase_issuer(self) -> str | None:
        if not self.supabase_url:
            return None
        return f"{self.supabase_url.rstrip('/')}/auth/v1"

    @field_validator("database_url")
    @classmethod
    def validate_postgres_database_url(cls, value: str) -> str:
        normalized = value.strip()
        if not (
            normalized.startswith("postgres://")
            or normalized.startswith("postgresql://")
            or normalized.startswith("postgresql+")
        ):
            raise ValueError(
                "DATABASE_URL must be a PostgreSQL connection string "
                "(starting with postgresql://, postgres://, or postgresql+...)."
            )
        return normalized

    @staticmethod
    def normalize_postgres_url(url: str) -> str:
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg2://", 1)
        elif url.startswith("postgresql://") and not url.startswith("postgresql+"):
            url = url.replace("postgresql://", "postgresql+psycopg2://", 1)

        # Ensure SSL mode is enabled for remote Supabase connections
        if ("supabase.co" in url or "pooler.supabase.com" in url) and "sslmode=" not in url:
            separator = "&" if "?" in url else "?"
            url = f"{url}{separator}sslmode=require"

        return url

    @property
    def sqlalchemy_database_url(self) -> str:
        return self.normalize_postgres_url(self.database_url)


settings = Settings()
