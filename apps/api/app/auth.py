"""Verify the Supabase access token (a JWT) that the frontend sends with each request.

Use it on any endpoint that needs a signed-in user:

    def endpoint(user: Annotated[CurrentUser, Depends(current_user)]): ...
"""

from dataclasses import dataclass, field
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import Settings, get_settings

# Asymmetric algorithms only. HS256 is refused on purpose: accepting it would let anyone
# who knows a public key forge tokens (the "algorithm confusion" attack).
ALLOWED_ALGORITHMS = ["ES256", "RS256"]
# Supabase sets this audience on tokens for signed-in users.
AUDIENCE = "authenticated"

_bearer = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class CurrentUser:
    id: str
    email: str | None
    # The verified token itself, forwarded to the Data API so Postgres applies RLS as this user.
    access_token: str = field(repr=False, default="")


@lru_cache
def _jwks_client_for(url: str) -> jwt.PyJWKClient:
    # Keys are fetched once and cached, so most requests need no network call.
    return jwt.PyJWKClient(url, cache_keys=True, lifespan=600, timeout=10)


def get_jwks_client(settings: Annotated[Settings, Depends(get_settings)]) -> jwt.PyJWKClient:
    if not settings.supabase_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured (SUPABASE_URL is missing).",
        )
    return _jwks_client_for(settings.supabase_jwks_url)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
    jwks_client: Annotated[jwt.PyJWKClient, Depends(get_jwks_client)],
) -> CurrentUser:
    """Return the signed-in user, or fail with 401 if the token is missing or invalid."""
    if credentials is None:
        raise _unauthorized("Not authenticated")

    token = credentials.credentials
    try:
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=ALLOWED_ALGORITHMS,
            audience=AUDIENCE,
            issuer=settings.supabase_issuer,
            options={"require": ["exp", "iat", "sub", "aud", "iss"]},
        )
    except jwt.PyJWKClientConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not reach the authentication server.",
        ) from exc
    except jwt.PyJWTError as exc:
        raise _unauthorized("Invalid or expired token") from exc

    return CurrentUser(id=claims["sub"], email=claims.get("email"), access_token=token)
