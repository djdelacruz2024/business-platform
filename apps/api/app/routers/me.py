from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.auth import CurrentUser, current_user

router = APIRouter(tags=["auth"])


class MeResponse(BaseModel):
    id: str
    email: str | None


@router.get("/me")
def me(user: Annotated[CurrentUser, Depends(current_user)]) -> MeResponse:
    """The signed-in user, as identified by the verified access token."""
    return MeResponse(id=user.id, email=user.email)
