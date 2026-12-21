"""A small client for Supabase's Data API (PostgREST) that acts as the signed-in user.

Every request carries the user's own access token, so Postgres applies row-level security
as that user. The backend therefore can't read or change another owner's data, even by
mistake, and holds no database password or secret key. See docs/DECISIONS.md (D-021).
"""

from functools import lru_cache
from typing import Annotated, Any

import httpx
from fastapi import Depends, HTTPException, status

from app.auth import CurrentUser, current_user
from app.config import Settings, get_settings


@lru_cache
def _shared_client() -> httpx.Client:
    return httpx.Client(timeout=10)


def get_http_client() -> httpx.Client:
    """The HTTP client used for the Data API. Tests replace it with a fake transport."""
    return _shared_client()


class DataApi:
    """Data API requests on behalf of one signed-in user."""

    def __init__(self, client: httpx.Client, settings: Settings, user: CurrentUser) -> None:
        self._client = client
        self._base_url = settings.supabase_rest_url
        self._headers = {
            "apikey": settings.supabase_publishable_key,
            "Authorization": f"Bearer {user.access_token}",
        }

    def request(
        self,
        method: str,
        table: str,
        *,
        params: dict[str, str] | None = None,
        json: dict[str, Any] | None = None,
    ) -> httpx.Response:
        headers = dict(self._headers)
        if method in ("POST", "PATCH"):
            headers["Prefer"] = "return=representation"  # Return the written row(s).
        try:
            return self._client.request(
                method, f"{self._base_url}/{table}", params=params, json=json, headers=headers
            )
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Could not reach the database.",
            ) from exc


def get_data_api(
    user: Annotated[CurrentUser, Depends(current_user)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx.Client, Depends(get_http_client)],
) -> DataApi:
    if not settings.supabase_publishable_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The database is not configured (SUPABASE_PUBLISHABLE_KEY is missing).",
        )
    return DataApi(client, settings, user)
