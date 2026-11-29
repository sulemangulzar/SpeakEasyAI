"""Finalized transcript reads and sequence handling."""

from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Message


async def list_messages(db: AsyncSession, conversation_id: uuid.UUID) -> list[Message]:
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.sequence_number.asc())
    )
    return list(result.scalars().all())


async def count_messages(db: AsyncSession, conversation_id: uuid.UUID) -> int:
    return (
        await db.scalar(
            select(func.count()).select_from(Message).where(Message.conversation_id == conversation_id)
        )
        or 0
    )


async def next_sequence_number(db: AsyncSession, conversation_id: uuid.UUID) -> int:
    current_max = await db.scalar(
        select(func.max(Message.sequence_number)).where(Message.conversation_id == conversation_id)
    )
    return (current_max or 0) + 1


async def recent_messages(
    db: AsyncSession, conversation_id: uuid.UUID, limit: int
) -> list[Message]:
    """Latest `limit` messages, returned oldest-first."""
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.sequence_number.desc())
        .limit(limit)
    )
    return list(reversed(result.scalars().all()))


async def messages_before(
    db: AsyncSession, conversation_id: uuid.UUID, sequence_number: int
) -> list[Message]:
    result = await db.execute(
        select(Message)
        .where(
            Message.conversation_id == conversation_id,
            Message.sequence_number < sequence_number,
        )
        .order_by(Message.sequence_number.asc())
    )
    return list(result.scalars().all())
