"""Application settings, read from environment variables or a local .env file."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: str = "development"
    # Origins allowed to call the API from a browser (the Next.js frontend).
    # In .env, set as a JSON list: CORS_ORIGINS=["http://localhost:3000"]
    cors_origins: list[str] = ["http://localhost:3000"]
    # Supabase project URL, e.g. https://<ref>.supabase.co. Not a secret.
    # Required for endpoints that need a signed-in user; /health works without it.
    supabase_url: str = ""
    # Supabase publishable key (sb_publishable_…). Public by design; identifies the project to
    # the Data API. Row-level security, not this key, decides what each request may access.
    supabase_publishable_key: str = ""
    # Which AI writes website drafts: "anthropic" (the real model) or "fake" (fixed text, for
    # tests and for trying the app without an API key). See app/website_writer.py.
    ai_provider: str = "anthropic"
    # Anthropic API key (sk-ant-…). Secret: only in .env locally and the host's settings.
    # Left empty, the Anthropic SDK looks for credentials itself (ANTHROPIC_API_KEY in the
    # environment, or a profile from `ant auth login`).
    anthropic_api_key: str = ""
    # The model that writes website drafts.
    ai_model: str = "claude-opus-5-6"

    @property
    def supabase_issuer(self) -> str:
        """The `iss` claim Supabase puts in its access tokens."""
        return f"{self.supabase_url.rstrip('/')}/auth/v1"

    @property
    def supabase_rest_url(self) -> str:
        """Base URL of the Supabase Data API (PostgREST)."""
        return f"{self.supabase_url.rstrip('/')}/rest/v1"

    @property
    def supabase_jwks_url(self) -> str:
        """Where Supabase publishes the public keys that sign its access tokens."""
        return f"{self.supabase_issuer}/.well-known/jwks.json"


@lru_cache
def get_settings() -> Settings:
    return Settings()
