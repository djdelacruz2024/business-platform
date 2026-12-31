"""Tests for /business, against a fake Supabase Data API (no network)."""

import json
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from urllib.parse import parse_qs

import httpx
import pytest
from fastapi.testclient import TestClient

from app.auth import CurrentUser, current_user
from app.config import Settings, get_settings
from app.main import app
from app.routers.business import DETAIL_FIELDS
from app.supabase_rest import get_http_client

SUPABASE_URL = "https://test-project.supabase.co"
PUBLISHABLE_KEY = "sb_publishable_test"
ALICE = CurrentUser(id="alice-id", email="alice@example.com", access_token="alice-token")
BOB = CurrentUser(id="bob-id", email="bob@example.com", access_token="bob-token")
TOKEN_OWNERS = {"alice-token": "alice-id", "bob-token": "bob-id"}


class FakeDataApi:
    """Imitates PostgREST + RLS for the businesses table: each token only sees its own row."""

    def __init__(self) -> None:
        self.rows: list[dict] = []
        self.requests: list[httpx.Request] = []

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        assert request.url.path == "/rest/v1/businesses"
        owner = TOKEN_OWNERS.get(request.headers["authorization"].removeprefix("Bearer "))
        if owner is None:
            return httpx.Response(401, json={"message": "JWT invalid"})

        visible = [row for row in self.rows if row["owner_id"] == owner]  # RLS
        query = parse_qs(request.url.query.decode())
        if "owner_id" in query:
            visible = [r for r in visible if f"eq.{r['owner_id']}" == query["owner_id"][0]]

        if request.method == "GET":
            return httpx.Response(200, json=[self._public(r) for r in visible])
        body = json.loads(request.content)
        now = datetime.now(UTC).isoformat()
        if request.method == "POST":
            if any(row["owner_id"] == owner for row in self.rows):
                return httpx.Response(409, json={"code": "23505"})
            row = {"id": str(uuid.uuid4()), "owner_id": owner, "created_at": now}
            row |= dict.fromkeys(DETAIL_FIELDS) | body
            row["updated_at"] = now
            self.rows.append(row)
            return httpx.Response(201, json=[self._public(row)])
        if request.method == "PATCH":
            for row in visible:
                row.update(body, updated_at=now)
            return httpx.Response(200, json=[self._public(r) for r in visible])
        return httpx.Response(405)

    @staticmethod
    def _public(row: dict) -> dict:
        return {k: row[k] for k in ("id", "name", *DETAIL_FIELDS, "created_at", "updated_at")}


@pytest.fixture
def fake_db() -> FakeDataApi:
    return FakeDataApi()


@pytest.fixture
def as_user(fake_db: FakeDataApi) -> Iterator:
    """Returns a function that gives a TestClient signed in as the given user."""
    http = httpx.Client(transport=httpx.MockTransport(fake_db.handler))
    settings = Settings(supabase_url=SUPABASE_URL, supabase_publishable_key=PUBLISHABLE_KEY)
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_http_client] = lambda: http

    def sign_in(user: CurrentUser) -> TestClient:
        app.dependency_overrides[current_user] = lambda: user
        return TestClient(app)

    yield sign_in
    app.dependency_overrides.clear()


def test_no_business_returns_404(as_user) -> None:
    response = as_user(ALICE).get("/business")

    assert response.status_code == 404


def test_create_then_read_then_rename(as_user) -> None:
    client = as_user(ALICE)

    created = client.post("/business", json={"name": "  Alice's Salon  "})
    assert created.status_code == 201
    assert created.json()["name"] == "Alice's Salon"  # Surrounding whitespace is trimmed.

    read = client.get("/business")
    assert read.status_code == 200
    assert read.json()["id"] == created.json()["id"]

    renamed = client.patch("/business", json={"name": "Alice's Studio"})
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Alice's Studio"
    assert client.get("/business").json()["name"] == "Alice's Studio"


def test_second_business_is_rejected(as_user) -> None:
    client = as_user(ALICE)
    client.post("/business", json={"name": "First"})

    response = client.post("/business", json={"name": "Second"})

    assert response.status_code == 409


def test_owners_cannot_see_or_rename_each_others_business(as_user) -> None:
    as_user(ALICE).post("/business", json={"name": "Alice's Salon"})

    bob = as_user(BOB)
    assert bob.get("/business").status_code == 404
    assert bob.patch("/business", json={"name": "Hijacked"}).status_code == 404
    assert as_user(ALICE).get("/business").json()["name"] == "Alice's Salon"


@pytest.mark.parametrize("name", ["", "   ", "x" * 101])
def test_invalid_names_are_rejected(as_user, name: str) -> None:
    client = as_user(ALICE)

    assert client.post("/business", json={"name": name}).status_code == 422
    assert client.patch("/business", json={"name": name}).status_code == 422


def test_client_cannot_choose_owner_or_id(as_user, fake_db: FakeDataApi) -> None:
    as_user(ALICE).post("/business", json={"name": "Salon", "owner_id": "bob-id", "id": "x"})

    sent = json.loads(fake_db.requests[-1].content)
    assert sent == {"name": "Salon"}  # Only the name is ever sent to the database.


def test_every_request_carries_the_users_token_and_project_key(as_user, fake_db) -> None:
    client = as_user(ALICE)
    client.get("/business")
    client.post("/business", json={"name": "Salon"})
    client.patch("/business", json={"name": "Salon 2"})

    assert len(fake_db.requests) == 3
    for request in fake_db.requests:
        assert request.headers["authorization"] == "Bearer alice-token"
        assert request.headers["apikey"] == PUBLISHABLE_KEY


def test_signed_out_requests_are_rejected(as_user) -> None:  # Settings only; nobody signs in.
    client = TestClient(app)

    assert client.get("/business").status_code == 401
    assert client.post("/business", json={"name": "Salon"}).status_code == 401


def test_missing_publishable_key_returns_503(as_user) -> None:
    client = as_user(ALICE)
    # Set explicitly, so a key in a local .env file can't affect the test.
    settings = Settings(supabase_url=SUPABASE_URL, supabase_publishable_key="")
    app.dependency_overrides[get_settings] = lambda: settings

    assert client.get("/business").status_code == 503


DETAILS = {
    "business_type": "Hair salon",
    "description": "Family-run since 2010.",
    "phone": "(915) 555-0123",
    "contact_email": "hello@salon.example",
    "address": "123 Main St, El Paso, TX",
}


def test_new_business_has_no_details(as_user) -> None:
    created = as_user(ALICE).post("/business", json={"name": "Salon"}).json()

    assert {field: created[field] for field in DETAIL_FIELDS} == dict.fromkeys(DETAIL_FIELDS)


def test_details_are_saved_and_trimmed(as_user) -> None:
    client = as_user(ALICE)
    client.post("/business", json={"name": "Salon"})

    padded = {field: f"  {value}  " for field, value in DETAILS.items()}
    response = client.patch("/business", json=padded)

    assert response.status_code == 200
    saved = client.get("/business").json()
    assert {field: saved[field] for field in DETAIL_FIELDS} == DETAILS


def test_fields_left_out_stay_and_blank_fields_are_cleared(as_user) -> None:
    client = as_user(ALICE)
    client.post("/business", json={"name": "Salon"})
    client.patch("/business", json=DETAILS)

    updated = client.patch("/business", json={"phone": "   ", "address": ""}).json()

    assert updated["phone"] is None
    assert updated["address"] is None
    assert updated["name"] == "Salon"
    assert updated["business_type"] == "Hair salon"


@pytest.mark.parametrize(
    "change",
    [
        {"business_type": "x" * 61},
        {"description": "x" * 501},
        {"phone": "call me"},
        {"phone": "555-12"},  # Fewer than 7 digits.
        {"phone": "1" * 31},
        {"contact_email": "not-an-email"},
        {"contact_email": "two@@example.com"},
        {"address": "x" * 201},
        {"name": None},  # A business can't lose its name.
        {},  # Nothing to update.
    ],
)
def test_invalid_details_are_rejected(as_user, fake_db: FakeDataApi, change: dict) -> None:
    client = as_user(ALICE)
    client.post("/business", json={"name": "Salon"})

    assert client.patch("/business", json=change).status_code == 422
    assert fake_db.requests[-1].method == "POST"  # Nothing reached the database.


def test_only_known_fields_are_sent_on_update(as_user, fake_db: FakeDataApi) -> None:
    client = as_user(ALICE)
    client.post("/business", json={"name": "Salon"})

    client.patch("/business", json={"phone": "915 555 0123", "owner_id": "bob-id", "id": "x"})

    assert json.loads(fake_db.requests[-1].content) == {"phone": "915 555 0123"}


def test_owners_cannot_change_each_others_details(as_user) -> None:
    as_user(ALICE).post("/business", json={"name": "Alice's Salon"})

    assert as_user(BOB).patch("/business", json=DETAILS).status_code == 404
    assert as_user(ALICE).get("/business").json()["phone"] is None
