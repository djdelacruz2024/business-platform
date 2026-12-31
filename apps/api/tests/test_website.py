"""Tests for /business/website and the AI writer, with no network and no real model."""

import json
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from urllib.parse import parse_qs

import anthropic
import httpx
import httpx2
import pytest
from fastapi.testclient import TestClient

from app.auth import CurrentUser, current_user
from app.config import Settings, get_settings
from app.main import app
from app.routers.website import DAILY_LIMIT
from app.supabase_rest import get_http_client
from app.website_writer import (
    AnthropicWriter,
    BusinessFacts,
    FakeWriter,
    SiteContent,
    WritingFailed,
    get_website_writer,
)

ALICE = CurrentUser(id="alice-id", email="alice@example.com", access_token="alice-token")
BOB = CurrentUser(id="bob-id", email="bob@example.com", access_token="bob-token")
TOKEN_OWNERS = {"alice-token": "alice-id", "bob-token": "bob-id"}

CONTENT = {
    "headline": "Fresh bread every morning",
    "tagline": "A neighbourhood bakery that bakes everything by hand.",
    "about": ["We bake bread, cakes and pastries."],
    "highlights": [{"title": f"Reason {n}", "text": "A good reason."} for n in range(3)],
    "call_to_action": "Visit us today",
}


class FakeDataApi:
    """Imitates PostgREST + RLS for businesses, websites and website_generations."""

    def __init__(self) -> None:
        self.businesses: list[dict] = []
        self.websites: list[dict] = []
        self.generations: list[dict] = []
        self.requests: list[httpx.Request] = []

    def add_business(self, owner: str, **fields) -> dict:
        row = {"id": str(uuid.uuid4()), "owner_id": owner, "name": "Bakery", "description": None}
        row |= {"business_type": "Bakery"} | fields
        self.businesses.append(row)
        return row

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        owner = TOKEN_OWNERS.get(request.headers["authorization"].removeprefix("Bearer "))
        if owner is None:
            return httpx.Response(401, json={"message": "JWT invalid"})
        own_ids = {b["id"] for b in self.businesses if b["owner_id"] == owner}
        query = {k: v[0] for k, v in parse_qs(request.url.query.decode()).items()}
        table = request.url.path.removeprefix("/rest/v1/")
        body = json.loads(request.content) if request.content else {}
        now = datetime.now(UTC).isoformat()

        if table == "businesses":
            rows = [b for b in self.businesses if b["owner_id"] == owner]
            if "owner_id" in query:
                rows = [b for b in rows if f"eq.{b['owner_id']}" == query["owner_id"]]
            return httpx.Response(200, json=rows)

        if table == "website_generations" and request.method == "POST":
            if body["business_id"] not in own_ids:
                return httpx.Response(403, json={"code": "42501"})
            if sum(g["business_id"] == body["business_id"] for g in self.generations) >= 5:
                return httpx.Response(429, json={"code": "PT429"})
            self.generations.append({"business_id": body["business_id"], "created_at": now})
            return httpx.Response(201, json=[])

        if table == "websites":
            rows = [w for w in self.websites if w["business_id"] in own_ids]  # RLS
            if "business_id" in query:
                rows = [w for w in rows if f"eq.{w['business_id']}" == query["business_id"]]
            if request.method == "GET":
                return httpx.Response(200, json=rows)
            if request.method == "POST":
                if body["business_id"] not in own_ids:
                    return httpx.Response(403, json={"code": "42501"})
                row = {"id": str(uuid.uuid4()), **body, "updated_at": now}
                self.websites.append(row)
                return httpx.Response(201, json=[row])
            if request.method == "PATCH":
                for row in rows:
                    row.update(body, updated_at=now)
                return httpx.Response(200, json=rows)
        return httpx.Response(404)


class RecordingWriter:
    """A writer that records what it was given, and can be told to fail."""

    def __init__(self) -> None:
        self.calls: list[BusinessFacts] = []
        self.fail = False

    def generate_site_content(self, facts: BusinessFacts) -> tuple[SiteContent, str]:
        self.calls.append(facts)
        if self.fail:
            raise WritingFailed
        return SiteContent(**CONTENT), "test-model"


@pytest.fixture
def fake_db() -> FakeDataApi:
    return FakeDataApi()


@pytest.fixture
def writer() -> RecordingWriter:
    return RecordingWriter()


@pytest.fixture
def as_user(fake_db: FakeDataApi, writer: RecordingWriter) -> Iterator:
    http = httpx.Client(transport=httpx.MockTransport(fake_db.handler))
    settings = Settings(
        supabase_url="https://test-project.supabase.co", supabase_publishable_key="sb_test"
    )
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_http_client] = lambda: http
    app.dependency_overrides[get_website_writer] = lambda: writer

    def sign_in(user: CurrentUser) -> TestClient:
        app.dependency_overrides[current_user] = lambda: user
        return TestClient(app)

    yield sign_in
    app.dependency_overrides.clear()


def test_generating_saves_a_draft_that_can_be_read(as_user, fake_db, writer) -> None:
    fake_db.add_business("alice-id", name="Rise & Shine", description="Sourdough and cakes.")
    client = as_user(ALICE)
    assert client.get("/business/website").status_code == 404

    generated = client.post("/business/website/generate")

    assert generated.status_code == 200
    assert generated.json()["draft"] == CONTENT
    assert generated.json()["draft_model"] == "test-model"
    assert client.get("/business/website").json()["draft"] == CONTENT
    assert writer.calls == [
        BusinessFacts(
            name="Rise & Shine", business_type="Bakery", description="Sourdough and cakes."
        )
    ]


def test_regenerating_replaces_the_draft(as_user, fake_db) -> None:
    fake_db.add_business("alice-id")
    client = as_user(ALICE)

    client.post("/business/website/generate")
    client.post("/business/website/generate")

    assert len(fake_db.websites) == 1
    assert len(fake_db.generations) == 2


def test_the_writer_only_gets_name_type_and_description(as_user, fake_db, writer) -> None:
    fake_db.add_business("alice-id", phone="555 123 4567", contact_email="a@example.com")

    as_user(ALICE).post("/business/website/generate")

    assert set(writer.calls[0].model_dump()) == {"name", "business_type", "description"}


def test_a_type_of_business_is_needed(as_user, fake_db, writer) -> None:
    fake_db.add_business("alice-id", business_type=None)

    response = as_user(ALICE).post("/business/website/generate")

    assert response.status_code == 422
    assert "type of business" in response.json()["detail"]
    assert writer.calls == [] and fake_db.generations == []


def test_no_business_means_no_website(as_user, writer) -> None:
    client = as_user(ALICE)

    assert client.post("/business/website/generate").status_code == 404
    assert client.get("/business/website").status_code == 404
    assert writer.calls == []


def test_the_daily_limit_stops_generation_before_the_model_runs(as_user, fake_db, writer) -> None:
    fake_db.add_business("alice-id")
    client = as_user(ALICE)
    for _ in range(DAILY_LIMIT):
        assert client.post("/business/website/generate").status_code == 200

    response = client.post("/business/website/generate")

    assert response.status_code == 429
    assert len(writer.calls) == DAILY_LIMIT


def test_a_failed_generation_counts_and_keeps_the_old_draft(as_user, fake_db, writer) -> None:
    fake_db.add_business("alice-id")
    client = as_user(ALICE)
    client.post("/business/website/generate")
    writer.fail = True

    response = client.post("/business/website/generate")

    assert response.status_code == 502
    assert "try again" in response.json()["detail"]
    assert len(fake_db.generations) == 2
    assert client.get("/business/website").json()["draft"] == CONTENT


def test_owners_cannot_see_each_others_drafts(as_user, fake_db) -> None:
    fake_db.add_business("alice-id")
    fake_db.add_business("bob-id")
    as_user(ALICE).post("/business/website/generate")

    assert as_user(BOB).get("/business/website").status_code == 404


def test_an_unusable_stored_draft_reads_as_missing(as_user, fake_db) -> None:
    business = fake_db.add_business("alice-id")
    fake_db.websites.append(
        {
            "id": "w",
            "business_id": business["id"],
            "draft": {"headline": "only this"},
            "draft_model": "x",
            "updated_at": datetime.now(UTC).isoformat(),
        }
    )

    assert as_user(ALICE).get("/business/website").status_code == 404


def test_the_fake_writer_uses_the_facts() -> None:
    content, model = FakeWriter().generate_site_content(
        BusinessFacts(name="Rise & Shine", business_type="Bakery")
    )

    assert content.headline == "Welcome to Rise & Shine"
    assert model == "fake-writer"


# The real writer, against a mocked Anthropic API.


def _anthropic_reply(text: str, stop_reason: str = "end_turn") -> dict:
    return {
        "id": "msg_test",
        "type": "message",
        "role": "assistant",
        "model": "claude-opus-5-6",
        "content": [{"type": "text", "text": text}],
        "stop_reason": stop_reason,
        "stop_sequence": None,
        "usage": {"input_tokens": 10, "output_tokens": 10},
    }


def _writer(handler) -> AnthropicWriter:
    http = anthropic.DefaultHttpxClient(transport=httpx2.MockTransport(handler))
    client = anthropic.Anthropic(api_key="test-key", http_client=http, max_retries=0)
    return AnthropicWriter(client, "claude-opus-5-6")


FACTS = BusinessFacts(name="Rise & Shine", business_type="Bakery", description="Sourdough.")


def test_the_real_writer_sends_the_facts_and_parses_the_reply() -> None:
    sent: list[httpx2.Request] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        sent.append(request)
        return httpx2.Response(200, json=_anthropic_reply(json.dumps(CONTENT)))

    content, model = _writer(handler).generate_site_content(FACTS)

    assert content == SiteContent(**CONTENT)
    assert model == "claude-opus-5-6"
    body = json.loads(sent[0].content)
    assert body["model"] == "claude-opus-5-6"
    assert body["output_config"]["effort"] == "low"
    assert body["output_config"]["format"]["type"] == "json_schema"
    assert body["fallbacks"] == "default"
    assert "server-side-fallback-2026-07-01" in sent[0].headers["anthropic-beta"]
    facts_text = body["messages"][0]["content"]
    assert "Rise & Shine" in facts_text and "Bakery" in facts_text and "Sourdough." in facts_text


@pytest.mark.parametrize(
    "reply",
    [
        httpx2.Response(500, json={"type": "error", "error": {"type": "api_error"}}),
        httpx2.Response(200, json=_anthropic_reply("not json")),
        httpx2.Response(200, json=_anthropic_reply(json.dumps({**CONTENT, "highlights": []}))),
        httpx2.Response(200, json=_anthropic_reply(json.dumps(CONTENT), "refusal")),
        httpx2.Response(200, json=_anthropic_reply('{"headline": "Cut o', "max_tokens")),
    ],
    ids=["server error", "not json", "wrong shape", "refusal", "cut off"],
)
def test_the_real_writer_reports_unusable_replies(reply: httpx2.Response) -> None:
    with pytest.raises(WritingFailed):
        _writer(lambda request: reply).generate_site_content(FACTS)
