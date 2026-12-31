"""The signed-in owner's website draft: read it, or generate a new one with AI.

As for businesses, row-level security is the real boundary; the filters here are an extra
layer. The daily generation limit is enforced by the database (see the websites migration).
"""

from datetime import datetime
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ValidationError

from app.auth import CurrentUser, current_user
from app.supabase_rest import DataApi, get_data_api
from app.website_writer import (
    BusinessFacts,
    SiteContent,
    WebsiteWriter,
    WritingFailed,
    get_website_writer,
)

router = APIRouter(prefix="/business/website", tags=["website"])

DAILY_LIMIT = 5  # Must match public.limit_website_generations().
COLUMNS = "id,draft,draft_model,updated_at"


class Website(BaseModel):
    draft: SiteContent
    draft_model: str
    updated_at: datetime


def _rows(response: httpx.Response) -> list[dict]:
    if response.status_code in (401, 403):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not allowed by the database.")
    if response.is_error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The database request failed.")
    return response.json()


def _own_business(db: DataApi, user: CurrentUser) -> dict:
    rows = _rows(
        db.request(
            "GET",
            "businesses",
            params={"select": "id,name,business_type,description", "owner_id": f"eq.{user.id}"},
        )
    )
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You don't have a business yet.")
    return rows[0]


def _website_rows(db: DataApi, business_id: str) -> list[dict]:
    return _rows(
        db.request(
            "GET", "websites", params={"select": COLUMNS, "business_id": f"eq.{business_id}"}
        )
    )


@router.get("")
def get_website(
    user: Annotated[CurrentUser, Depends(current_user)],
    db: Annotated[DataApi, Depends(get_data_api)],
) -> Website:
    """The current draft, or 404 if none has been generated."""
    rows = _website_rows(db, _own_business(db, user)["id"])
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No website draft yet.")
    try:
        return Website(**rows[0])
    except ValidationError:  # Changed outside the app into something unusable.
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No usable website draft.") from None


@router.post("/generate")
def generate_website(
    user: Annotated[CurrentUser, Depends(current_user)],
    db: Annotated[DataApi, Depends(get_data_api)],
    writer: Annotated[WebsiteWriter, Depends(get_website_writer)],
) -> Website:
    """Writes a new draft from the business details, replacing any earlier draft."""
    business = _own_business(db, user)
    if not business.get("business_type"):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Add a type of business first, so the website can be written for it.",
        )

    # Logged before the model runs, so failed attempts count too: each one costs money.
    logged = db.request("POST", "website_generations", json={"business_id": business["id"]})
    if logged.status_code == 429:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"You've generated {DAILY_LIMIT} websites in the last 24 hours. Try again later.",
        )
    _rows(logged)

    try:
        content, model = writer.generate_site_content(BusinessFacts(**business))
    except WritingFailed:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "The website couldn't be written this time. Please try again in a minute.",
        ) from None

    changes = {"draft": content.model_dump(), "draft_model": model}
    if _website_rows(db, business["id"]):
        saved = db.request(
            "PATCH",
            "websites",
            params={"select": COLUMNS, "business_id": f"eq.{business['id']}"},
            json=changes,
        )
    else:
        saved = db.request(
            "POST",
            "websites",
            params={"select": COLUMNS},
            json={"business_id": business["id"], **changes},
        )
    rows = _rows(saved)
    if not rows:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The draft couldn't be saved.")
    return Website(**rows[0])
