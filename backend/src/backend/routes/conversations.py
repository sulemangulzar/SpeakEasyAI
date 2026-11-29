from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.config import settings
from backend.core.database import get_db
from backend.models import Conversation
from backend.schemas.conversation import (
    ConversationCreate,
    ConversationEnd,
    ConversationList,
    ConversationRead,
    TokenResponse,
)
from backend.services import conversation_service, livekit_service

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


async def get_conversation_or_404(
    conversation_id: uuid.UUID, db: AsyncSession
) -> Conversation:
    conversation = await conversation_service.get_conversation(db, conversation_id)
    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found"
        )
    return conversation


@router.post("", response_model=ConversationRead, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    payload: ConversationCreate | None = None,
    db: AsyncSession = Depends(get_db),
) -> Conversation:
    payload = payload or ConversationCreate()
    try:
        return await conversation_service.create_conversation(
            db, room_name=payload.room_name, summary=payload.summary
        )
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Room name already in use"
        ) from None


@router.get("", response_model=ConversationList)
async def list_conversations(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> ConversationList:
    items, total = await conversation_service.list_conversations(db, limit=limit, offset=offset)
    return ConversationList(
        items=[ConversationRead.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{conversation_id}", response_model=ConversationRead)
async def get_conversation(
    conversation_id: uuid.UUID, db: AsyncSession = Depends(get_db)
) -> Conversation:
    return await get_conversation_or_404(conversation_id, db)


@router.post("/{conversation_id}/end", response_model=ConversationRead)
async def end_conversation(
    conversation_id: uuid.UUID,
    payload: ConversationEnd | None = None,
    db: AsyncSession = Depends(get_db),
) -> Conversation:
    conversation = await get_conversation_or_404(conversation_id, db)
    return await conversation_service.end_conversation(
        db, conversation, summary=(payload.summary if payload else None)
    )


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(
    conversation_id: uuid.UUID, db: AsyncSession = Depends(get_db)
) -> None:
    conversation = await get_conversation_or_404(conversation_id, db)
    await conversation_service.delete_conversation(db, conversation)


@router.post("/{conversation_id}/token", response_model=TokenResponse)
async def create_token(
    request: Request,
    conversation_id: uuid.UUID,
    identity: str = Query(
        "student", min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_.-]+$"
    ),
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Join token for the browser. The agent is dispatched with the room."""
    conversation = await get_conversation_or_404(conversation_id, db)
    if conversation.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Conversation has ended"
        )
    # Never trust a browser-supplied Origin when minting a joining credential.
    origin = request.headers.get("origin")
    if origin and origin.rstrip("/") not in settings.cors_origin_list:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Origin not allowed"
        )
    return livekit_service.create_room_token(conversation, identity=identity)
