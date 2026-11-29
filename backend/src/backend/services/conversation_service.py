"""Conversation lifecycle. Plain SQLAlchemy, no HTTP concerns."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Conversation


def generate_room_name() -> str:
    """Unique, speakable room name; one per conversation."""
    return f"speakeasy-{uuid.uuid4().hex[:12]}"


async def create_conversation(
    db: AsyncSession,
    *,
    room_name: str | None = None,
    summary: str | None = None,
) -> Conversation:
    conversation = Conversation(
        room_name=room_name or generate_room_name(),
        status="active",
        summary=summary,
    )
    db.add(conversation)
    await db.commit()
    await db.refresh(conversation)
    return conversation


async def get_conversation(db: AsyncSession, conversation_id: uuid.UUID) -> Conversation | None:
    return await db.get(Conversation, conversation_id)


async def get_conversation_by_room(db: AsyncSession, room_name: str) -> Conversation | None:
    result = await db.execute(select(Conversation).where(Conversation.room_name == room_name))
    return result.scalar_one_or_none()


async def list_conversations(
    db: AsyncSession, *, limit: int = 20, offset: int = 0
) -> tuple[list[Conversation], int]:
    total = await db.scalar(select(func.count()).select_from(Conversation)) or 0
    result = await db.execute(
        select(Conversation)
        .order_by(Conversation.created_at.desc(), Conversation.id.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(result.scalars().all()), total


async def end_conversation(
    db: AsyncSession,
    conversation: Conversation,
    *,
    summary: str | None = None,
) -> Conversation:
    if conversation.status != "completed":
        conversation.status = "completed"
    if conversation.ended_at is None:
        conversation.ended_at = datetime.now(UTC)
    if summary is not None:
        conversation.summary = summary
    await db.commit()
    await db.refresh(conversation)
    return conversation


async def delete_conversation(db: AsyncSession, conversation: Conversation) -> None:
    # ORM cascade removes the messages; the FK is ON DELETE CASCADE too.
    await db.delete(conversation)
    await db.commit()
