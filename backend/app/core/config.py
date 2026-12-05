from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CLV Customer Intelligence API"
    app_version: str = "0.1.0"
    app_description: str = "API for customer lifetime value prediction and customer analytics"

    cors_origins: str = "http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173"

    # Database configuration (Defaults to local SQLite if DATABASE_URL is not set)
    # For Supabase PostgreSQL, set:
    # DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
    database_url: str = "sqlite:///./valora.db"
    db_echo: bool = False
    environment: str = "development"

    # Optional Supabase metadata (reads either SUPABASE_* or VITE_SUPABASE_* from .env)
    supabase_url: str | None = Field(
        default=None,
        validation_alias=AliasChoices("supabase_url", "vite_supabase_url"),
    )
    supabase_key: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "supabase_key",
            "vite_supabase_publishable_key",
            "supabase_publishable_key",
            "vite_supabase_anon_key",
            "supabase_anon_key",
        ),
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def sqlalchemy_database_url(self) -> str:
        url = self.database_url
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg2://", 1)
        elif url.startswith("postgresql://") and not url.startswith("postgresql+"):
            url = url.replace("postgresql://", "postgresql+psycopg2://", 1)

        # Ensure SSL mode is enabled for remote Supabase connections
        if ("supabase.co" in url or "pooler.supabase.com" in url) and "sslmode=" not in url:
            separator = "&" if "?" in url else "?"
            url = f"{url}{separator}sslmode=require"

        return url


settings = Settings()
