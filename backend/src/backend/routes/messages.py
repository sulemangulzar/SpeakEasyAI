from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.database import get_db
from backend.models import Message
from backend.routes.conversations import get_conversation_or_404
from backend.schemas.message import MessageList, MessageRead
from backend.services import message_service

router = APIRouter(
    prefix="/api/conversations/{conversation_id}/messages", tags=["messages"]
)


@router.get("", response_model=MessageList)
async def list_messages(
    conversation_id: uuid.UUID, db: AsyncSession = Depends(get_db)
) -> MessageList:
    """Finalized messages in sequence order, oldest first."""
    await get_conversation_or_404(conversation_id, db)
    messages: list[Message] = await message_service.list_messages(db, conversation_id)
    return MessageList(
        items=[MessageRead.model_validate(message) for message in messages],
        total=len(messages),
    )


@router.get("/recent", response_model=MessageList)
async def list_recent_messages(
    conversation_id: uuid.UUID,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
) -> MessageList:
    await get_conversation_or_404(conversation_id, db)
    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="limit must be 1-100"
        )
    messages = await message_service.recent_messages(db, conversation_id, limit)
    return MessageList(
        items=[MessageRead.model_validate(message) for message in messages],
        total=len(messages),
    )
