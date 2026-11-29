import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Role = Literal["user", "assistant"]


class MessageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    conversation_id: uuid.UUID
    role: str
    content: str
    sequence_number: int
    created_at: datetime


class MessageCreate(BaseModel):
    """Used internally by the agent and by the tests."""

    role: Role
    content: str = Field(min_length=1, max_length=10_000)


class MessageList(BaseModel):
    items: list[MessageRead]
    total: int
