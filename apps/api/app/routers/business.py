"""The signed-in owner's business: read, create and rename.

Row-level security in Postgres is the real boundary (see the businesses migration). The
`owner_id` filters below are an extra layer, so a policy mistake alone can't widen access.
"""

from datetime import datetime
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, StringConstraints

from app.auth import CurrentUser, current_user
from app.supabase_rest import DataApi, get_data_api

router = APIRouter(prefix="/business", tags=["business"])

COLUMNS = "id,name,created_at,updated_at"
BusinessName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]


class BusinessIn(BaseModel):
    name: BusinessName


class Business(BaseModel):
    id: str
    name: str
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
def rename_business(
    body: BusinessIn,
    user: Annotated[CurrentUser, Depends(current_user)],
    db: Annotated[DataApi, Depends(get_data_api)],
) -> Business:
    """Rename the signed-in owner's business."""
    rows = _check(
        db.request(
            "PATCH",
            "businesses",
            params={"select": COLUMNS, "owner_id": f"eq.{user.id}"},
            json={"name": body.name},
        )
    )
    return _one_or_404(rows)
