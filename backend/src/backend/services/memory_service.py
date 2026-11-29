"""Conversation memory for the voice agent.

Every public function here opens its own short session and swallows database
errors: a failed transcript write must never kill a live voice call. Failures are
logged so they can be recovered from the stored rows later.
"""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass, field

from sqlalchemy.exc import IntegrityError

from backend.core.database import SessionLocal
from backend.core.config import settings
from backend.models import Conversation, Message
from backend.services import conversation_service, message_service

logger = logging.getLogger("speakeasy.memory")


@dataclass(slots=True)
class MessageRecord:
    role: str
    content: str


@dataclass(slots=True)
class ConversationMemory:
    conversation_id: uuid.UUID
    history: list[MessageRecord] = field(default_factory=list)
    summary: str | None = None


async def add_message(conversation_id: uuid.UUID, role: str, content: str) -> Message | None:
    """Append one finalized message, allocating the next sequence number."""
    content = content.strip()
    if not content:
        return None

    for _ in range(3):
        try:
            async with SessionLocal() as db:
                if await conversation_service.get_conversation(db, conversation_id) is None:
                    logger.warning("not saving message: conversation %s not found", conversation_id)
                    return None

                message = Message(
                    conversation_id=conversation_id,
                    role=role,
                    content=content,
                    sequence_number=await message_service.next_sequence_number(
                        db, conversation_id
                    ),
                )
                db.add(message)
                await db.commit()
                await db.refresh(message)
                return message
        except IntegrityError:
            # Another writer took the same sequence number; recompute and retry.
            logger.debug("sequence conflict for conversation %s, retrying", conversation_id)
            continue
        except Exception as exc:  # noqa: BLE001 - never break the call
            logger.error("failed to save %s message for %s: %s", role, conversation_id, exc)
            return None

    logger.error("gave up saving %s message for %s after 3 attempts", role, conversation_id)
    return None


async def add_user_message(conversation_id: uuid.UUID, content: str) -> Message | None:
    return await add_message(conversation_id, "user", content)


async def add_assistant_message(conversation_id: uuid.UUID, content: str) -> Message | None:
    return await add_message(conversation_id, "assistant", content)


async def load_conversation_history(
    conversation_id: uuid.UUID, limit: int | None = None
) -> list[MessageRecord]:
    try:
        async with SessionLocal() as db:
            if limit is None:
                rows = await message_service.list_messages(db, conversation_id)
            else:
                rows = await message_service.recent_messages(db, conversation_id, limit)
            return [MessageRecord(role=row.role, content=row.content) for row in rows]
    except Exception as exc:  # noqa: BLE001
        logger.error("failed to load history for %s: %s", conversation_id, exc)
        return []


async def get_recent_context(
    conversation_id: uuid.UUID, limit: int = 20
) -> list[dict[str, str]]:
    """Latest finalized messages as plain dicts, oldest first."""
    history = await load_conversation_history(conversation_id, limit=limit)
    return [{"role": record.role, "content": record.content} for record in history]


async def update_conversation_summary(conversation_id: uuid.UUID, summary: str) -> bool:
    try:
        async with SessionLocal() as db:
            conversation = await conversation_service.get_conversation(db, conversation_id)
            if conversation is None:
                return False
            conversation.summary = summary
            await db.commit()
            return True
    except Exception as exc:  # noqa: BLE001
        logger.error("failed to save summary for %s: %s", conversation_id, exc)
        return False


def _extractive_summary(messages: list[Message], max_chars: int = 600) -> str:
    """Cheap, deterministic summary of older turns.

    The demo does not spend an extra LLM call mid-conversation. We keep the
    opening lines of the older part of the conversation, which is where the
    student's topic and level were established.
    """
    lines = [
        f"{'Student' if message.role == 'user' else 'Tutor'}: {message.content.strip()}"
        for message in messages
        if message.content.strip()
    ]
    if not lines:
        return ""

    text = " ".join(lines)
    if len(text) > max_chars:
        text = text[:max_chars].rsplit(" ", 1)[0] + "..."
    return f"Earlier in this conversation: {text}"


async def build_memory(
    conversation_id: uuid.UUID, max_messages: int | None = None
) -> ConversationMemory | None:
    """Context for a fresh agent session: summary + latest messages.

    Older turns are folded into `conversations.summary` the first time the
    history outgrows the window, so a restart rebuilds context cheaply.
    """
    max_messages = max_messages or getattr(settings, "memory_max_messages", 20)

    try:
        async with SessionLocal() as db:
            conversation = await conversation_service.get_conversation(db, conversation_id)
            if conversation is None:
                logger.warning("no conversation %s to load memory for", conversation_id)
                return None

            total = await message_service.count_messages(db, conversation_id)
            summary = conversation.summary

            if total > max_messages and not summary:
                recent = await message_service.recent_messages(db, conversation_id, max_messages)
                older = await message_service.messages_before(
                    db, conversation_id, recent[0].sequence_number
                )
                summary = _extractive_summary(older) or None
                if summary:
                    conversation.summary = summary
                    await db.commit()
                    logger.info("summarized %d older messages for %s", len(older), conversation_id)

            recent = await message_service.recent_messages(db, conversation_id, max_messages)
            return ConversationMemory(
                conversation_id=conversation_id,
                history=[MessageRecord(role=row.role, content=row.content) for row in recent],
                summary=summary,
            )
    except Exception as exc:  # noqa: BLE001
        logger.error("failed to build memory for %s: %s", conversation_id, exc)
        return None


async def _find_conversation_by_room(room_name: str) -> Conversation | None:
    try:
        async with SessionLocal() as db:
            return await conversation_service.get_conversation_by_room(db, room_name)
    except Exception as exc:  # noqa: BLE001
        logger.error("failed to look up room %s: %s", room_name, exc)
        return None


async def resolve_conversation_id(
    conversation_id: str | uuid.UUID | None, room_name: str
) -> uuid.UUID | None:
    """Prefer the job metadata, fall back to the room name created by the API."""
    if conversation_id:
        try:
            candidate = uuid.UUID(str(conversation_id))
        except ValueError:
            logger.warning("ignoring malformed conversation id %r", conversation_id)
        else:
            return candidate

    conversation = await _find_conversation_by_room(room_name)
    if conversation is None:
        logger.warning("no conversation matches room %s; running without persistence", room_name)
        return None
    return conversation.id
