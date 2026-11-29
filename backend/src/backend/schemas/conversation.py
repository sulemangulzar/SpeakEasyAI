import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ConversationCreate(BaseModel):
    """Optional body: everything else is generated server-side."""

    room_name: str | None = Field(
        default=None, max_length=128, description="Leave empty to generate one."
    )
    summary: str | None = Field(default=None, description="Optional imported summary.")


class ConversationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    room_name: str
    status: str
    summary: str | None
    created_at: datetime
    updated_at: datetime
    ended_at: datetime | None


class ConversationEnd(BaseModel):
    summary: str | None = Field(
        default=None, description="Final summary; stored when provided."
    )


class ConversationList(BaseModel):
    items: list[ConversationRead]
    total: int
    limit: int
    offset: int


class TokenResponse(BaseModel):
    token: str
    url: str
    room_name: str
    identity: str
    conversation_id: uuid.UUID
    expires_in: int


class HealthResponse(BaseModel):
    status: str
    database: str
