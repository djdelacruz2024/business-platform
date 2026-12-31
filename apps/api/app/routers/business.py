"""The signed-in owner's business: read, create, and update its name and details.

Row-level security in Postgres is the real boundary (see the businesses migrations). The
`owner_id` filters below are an extra layer, so a policy mistake alone can't widen access.
The database repeats the validation below in check constraints.
"""

from datetime import datetime
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import AfterValidator, BaseModel, BeforeValidator, StringConstraints

from app.auth import CurrentUser, current_user
from app.supabase_rest import DataApi, get_data_api

router = APIRouter(prefix="/business", tags=["business"])

DETAIL_FIELDS = ("business_type", "description", "phone", "contact_email", "address")
COLUMNS = ",".join(("id", "name", *DETAIL_FIELDS, "created_at", "updated_at"))

BusinessName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]


def _blank_to_none(value: object) -> object:
    """Trim text, and treat blank text as "no value" so it's stored as null."""
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _check_phone(value: str | None) -> str | None:
    if value is not None and sum(c.isdigit() for c in value) < 7:
        raise ValueError("A phone number needs at least 7 digits.")
    return value


def _optional_text(max_length: int, pattern: str | None = None):
    """Optional text: blank becomes None, and the limits apply only to actual text."""
    text = Annotated[str, StringConstraints(max_length=max_length, pattern=pattern)]
    return Annotated[text | None, BeforeValidator(_blank_to_none)]


BusinessType = _optional_text(60)
Description = _optional_text(500)
Phone = Annotated[_optional_text(30, r"^[0-9+(). -]+$"), AfterValidator(_check_phone)]
ContactEmail = _optional_text(254, r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
Address = _optional_text(200)


class BusinessIn(BaseModel):
    name: BusinessName


class BusinessUpdate(BaseModel):
    """Fields to change. A field left out stays as it is; a blank one is cleared."""

    name: BusinessName | None = None
    business_type: BusinessType = None
    description: Description = None
    phone: Phone = None
    contact_email: ContactEmail = None
    address: Address = None


class Business(BaseModel):
    id: str
    name: str
    business_type: str | None = None
    description: str | None = None
    phone: str | None = None
    contact_email: str | None = None
    address: str | None = None
    created_at: datetime
    updated_at: datetime


def _check(response: httpx.Response) -> list[dict]:
    """Map Data API failures to API errors, and return the rows on success."""
    if response.status_code in (401, 403):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not allowed by the database.")
    if response.status_code == 409:  # Unique violation: this owner already has a business.
        raise HTTPException(status.HTTP_409_CONFLICT, "You already have a business.")
    if response.is_error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The database request failed.")
    return response.json()


def _one_or_404(rows: list[dict]) -> Business:
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You don't have a business yet.")
    return Business(**rows[0])


@router.get("")
def get_business(
    user: Annotated[CurrentUser, Depends(current_user)],
    db: Annotated[DataApi, Depends(get_data_api)],
) -> Business:
    """The signed-in owner's business, or 404 if they haven't created one."""
    rows = _check(
        db.request("GET", "businesses", params={"select": COLUMNS, "owner_id": f"eq.{user.id}"})
    )
    return _one_or_404(rows)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_business(body: BusinessIn, db: Annotated[DataApi, Depends(get_data_api)]) -> Business:
    """Create the signed-in owner's business. The database sets owner_id from the token."""
    rows = _check(
        db.request("POST", "businesses", params={"select": COLUMNS}, json={"name": body.name})
    )
    return _one_or_404(rows)


@router.patch("")
def update_business(
    body: BusinessUpdate,
    user: Annotated[CurrentUser, Depends(current_user)],
    db: Annotated[DataApi, Depends(get_data_api)],
) -> Business:
    """Update the signed-in owner's business name and details."""
    changes = body.model_dump(exclude_unset=True)
    if changes.get("name", "") is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "A business needs a name.")
    if not changes:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Nothing to update.")
    rows = _check(
        db.request(
            "PATCH",
            "businesses",
            params={"select": COLUMNS, "owner_id": f"eq.{user.id}"},
            json=changes,
        )
    )
    return _one_or_404(rows)
