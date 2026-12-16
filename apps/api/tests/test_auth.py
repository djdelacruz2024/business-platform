"""Tests for Supabase token verification, using a locally generated key (no network)."""

import time
from collections.abc import Iterator

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from app.auth import ALLOWED_ALGORITHMS, get_jwks_client
from app.config import Settings, get_settings
from app.main import app

SUPABASE_URL = "https://test-project.supabase.co"
ISSUER = f"{SUPABASE_URL}/auth/v1"
KID = "test-key"
USER_ID = "11111111-1111-1111-1111-111111111111"


class FakeJWKSClient:
    """Stands in for PyJWKClient: always returns our test public key."""

    def __init__(self, public_key: ec.EllipticCurvePublicKey) -> None:
        jwk = jwt.algorithms.ECAlgorithm.to_jwk(public_key, as_dict=True)
        self._key = jwt.PyJWK({**jwk, "kid": KID, "alg": "ES256"})

    def get_signing_key_from_jwt(self, token: str) -> jwt.PyJWK:
        return self._key


@pytest.fixture
def signing_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture
def client(signing_key: ec.EllipticCurvePrivateKey) -> Iterator[TestClient]:
    app.dependency_overrides[get_settings] = lambda: Settings(supabase_url=SUPABASE_URL)
    app.dependency_overrides[get_jwks_client] = lambda: FakeJWKSClient(signing_key.public_key())
    yield TestClient(app)
    app.dependency_overrides.clear()


def make_token(key: object, algorithm: str = "ES256", **overrides: object) -> str:
    now = int(time.time())
    claims = {
        "sub": USER_ID,
        "email": "owner@example.com",
        "aud": "authenticated",
        "iss": ISSUER,
        "role": "authenticated",
        "iat": now,
        "exp": now + 3600,
        **overrides,
    }
    # An override of None removes the claim entirely.
    claims = {name: value for name, value in claims.items() if value is not None}
    return jwt.encode(claims, key, algorithm=algorithm, headers={"kid": KID})


def get_me(client: TestClient, token: str | None) -> tuple[int, dict]:
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    response = client.get("/me", headers=headers)
    return response.status_code, response.json()


def test_valid_token_returns_user(client: TestClient, signing_key) -> None:
    status, body = get_me(client, make_token(signing_key))

    assert status == 200
    assert body == {"id": USER_ID, "email": "owner@example.com"}


def test_missing_token_is_rejected(client: TestClient) -> None:
    response = client.get("/me")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


@pytest.mark.parametrize(
    "overrides",
    [
        pytest.param({"exp": int(time.time()) - 60}, id="expired"),
        pytest.param({"aud": "anon"}, id="wrong-audience"),
        pytest.param({"iss": "https://other-project.supabase.co/auth/v1"}, id="wrong-issuer"),
        pytest.param({"sub": None}, id="missing-subject"),
    ],
)
def test_invalid_claims_are_rejected(client: TestClient, signing_key, overrides: dict) -> None:
    status, _ = get_me(client, make_token(signing_key, **overrides))

    assert status == 401


def test_token_signed_with_another_key_is_rejected(client: TestClient) -> None:
    attacker_key = ec.generate_private_key(ec.SECP256R1())

    status, _ = get_me(client, make_token(attacker_key))

    assert status == 401


def test_hs256_token_is_rejected(client: TestClient) -> None:
    # Symmetric (shared-secret) tokens must never be accepted. Check the allow-list itself:
    # PyJWT would also refuse an EC key as an HMAC secret, so the request alone can't prove it.
    assert "HS256" not in ALLOWED_ALGORITHMS
    token = make_token("any-shared-secret-at-least-32-bytes-long!!", algorithm="HS256")

    status, _ = get_me(client, token)

    assert status == 401


def test_garbage_token_is_rejected(client: TestClient) -> None:
    status, _ = get_me(client, "not-a-jwt")

    assert status == 401


def test_missing_supabase_url_returns_503() -> None:
    app.dependency_overrides[get_settings] = lambda: Settings(supabase_url="")
    try:
        response = TestClient(app).get("/me", headers={"Authorization": "Bearer x"})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
