from __future__ import annotations

import asyncio
import json
import logging
import uuid
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from livekit import agents
from livekit.agents import Agent, AgentSession, ChatContext, RunContext, function_tool
from livekit.agents.voice.events import ConversationItemAddedEvent, ErrorEvent
from livekit.plugins import cartesia, groq, silero

from backend.core.config import settings
from backend.agent.agent_prompts import SPEAKEASY_SYSTEM_PROMPT
from backend.services import memory_service

logger = logging.getLogger("speakeasy.agent")

# Loaded on-device. The session default is LiveKit's *inference* VAD, which adds a
# network round-trip to every turn and breaks turns whenever that request fails.
VAD = silero.VAD.load(
    min_silence_duration=settings.vad_min_silence,
    prefix_padding_duration=0.3,
    activation_threshold=0.5,
)


class SpeakEasyAgent(Agent):
    def __init__(self, chat_ctx: ChatContext | None = None) -> None:
        super().__init__(instructions=SPEAKEASY_SYSTEM_PROMPT, chat_ctx=chat_ctx)

    @function_tool
    async def get_current_datetime(
        self,
        context: RunContext,
        timezone_name: str | None = None,
    ) -> dict[str, Any]:
        """Get the current date and time in the requested timezone.

        Call this only when the student asks about today's date, the day of the
        week, or the current time.
        """

        timezone_name = timezone_name or settings.user_timezone

        try:
            timezone = ZoneInfo(timezone_name)
        except ZoneInfoNotFoundError:
            return {
                "success": False,
                "error": (
                    f"Unknown timezone: {timezone_name}. "
                    "Use a valid IANA timezone."
                ),
            }

        now = datetime.now(timezone)

        return {
            "success": True,
            "data": {
                "timezone": timezone_name,
                "date": now.strftime("%A, %B %d, %Y"),
                "time": now.strftime("%I:%M %p"),
                "iso": now.isoformat(),
            },
            "error": None,
        }


def _parse_conversation_id(metadata: str | None) -> str | None:
    if not metadata:
        return None
    try:
        data = json.loads(metadata)
        if isinstance(data, dict) and data.get("conversation_id"):
            return str(data["conversation_id"])
    except json.JSONDecodeError:
        logger.warning("invalid job metadata JSON: %r", metadata)
    return None


def _build_chat_context(
    memory: memory_service.ConversationMemory | None,
) -> ChatContext | None:
    if memory is None or (not memory.summary and not memory.history):
        return None
    chat_ctx = ChatContext.empty()
    if memory.summary:
        chat_ctx.add_message(role="system", content=memory.summary)
    for item in memory.history:
        if item.role in ("user", "assistant"):
            chat_ctx.add_message(role=item.role, content=item.content)
    return chat_ctx


async def entrypoint(ctx: agents.JobContext) -> None:
    await ctx.connect()

    raw_conv_id = _parse_conversation_id(getattr(ctx.job, "metadata", None))
    conversation_id: uuid.UUID | None = await memory_service.resolve_conversation_id(
        raw_conv_id, ctx.room.name
    )
    memory = (
        await memory_service.build_memory(conversation_id)
        if conversation_id is not None
        else None
    )
    chat_ctx = _build_chat_context(memory)

    logger.info(
        "SpeakEasy AI | room=%s | conversation_id=%s | history=%d | Groq LLM=%s | Cartesia STT=ink-2 | Cartesia TTS=%s",
        ctx.room.name,
        conversation_id,
        len(memory.history) if memory else 0,
        settings.groq_llm_model,
        settings.cartesia_model,
    )

    session = AgentSession(
        vad=VAD,
        turn_handling={
            # "vad" = turn ends on local voice-activity detection. The default is
            # a network EOT model that adds a round-trip to every turn.
            "turn_detection": "vad",
            "endpointing": {
                # 0.3s of silence ends the turn: the single biggest latency win.
                "min_delay": 0.3,
                "max_delay": 2.0,
            },
            "interruption": {
                "enabled": True,
                "min_duration": 0.4,
                "false_interruption_timeout": 1.0,
                "resume_false_interruption": True,
            },
            "preemptive_generation": {
                # Start the LLM (and TTS) on the interim transcript, so the reply
                # is already in flight by the time the turn is confirmed.
                "enabled": True,
                "preemptive_tts": True,
            },
        },
        stt=cartesia.STT(
            api_key=settings.cartesia_api_key,
            model="ink-2",
            language="en",
        ),
        llm=groq.LLM(
            api_key=settings.groq_api_key,
            model=settings.groq_llm_model,
            temperature=0.6,
            # Spoken replies stay short; long replies are the other half of latency.
            max_completion_tokens=200,
        ),
        tts=cartesia.TTS(
            api_key=settings.cartesia_api_key,
            model=settings.cartesia_model,
            voice=settings.cartesia_voice_id,
        ),
    )

    @session.on("error")
    def _on_error(ev: ErrorEvent) -> None:
        # Without this, a failing provider just makes the agent go silent.
        logger.error(
            "session error from %s: %s: %s",
            type(ev.source).__name__,
            type(ev.error).__name__,
            ev.error,
        )

    @session.on("conversation_item_added")
    def _on_item(ev: ConversationItemAddedEvent) -> None:
        # Per-turn latency, e.g. "end_of_turn_delay=300ms llm_node_ttft=90ms".
        metrics = getattr(ev.item, "metrics", None) or {}
        timings = " ".join(
            f"{k}={v * 1000:.0f}ms"
            for k, v in metrics.items()
            if k.endswith(("_delay", "_ttft", "_ttfb")) and isinstance(v, float)
        )
        if timings:
            logger.info("[latency] %s %s", getattr(ev.item, "role", "?"), timings)

        if conversation_id is not None:
            role = getattr(ev.item, "role", None)
            text = getattr(ev.item, "text_content", None)
            if role in ("user", "assistant") and isinstance(text, str) and text.strip():
                asyncio.create_task(
                    memory_service.add_message(conversation_id, role, text)
                )

    await session.start(
        room=ctx.room,
        agent=SpeakEasyAgent(chat_ctx=chat_ctx),
    )

    if not memory or not memory.history:
        await session.generate_reply(
            instructions=(
                "Greet the student in one short sentence and welcome them to SpeakEasy AI. "
                "Then ask them to say one or two sentences about their day so you can "
                "judge their English level. Do not ask them to pick a level."
            )
        )


if __name__ == "__main__":
    missing = []
    if not settings.livekit_url:
        missing.append("LIVEKIT_URL")
    if not settings.livekit_api_key:
        missing.append("LIVEKIT_API_KEY")
    if not settings.livekit_api_secret:
        missing.append("LIVEKIT_API_SECRET")
    if not settings.groq_api_key:
        missing.append("GROQ_API_KEY")
    if not settings.cartesia_api_key:
        missing.append("CARTESIA_API_KEY")
    if not settings.cartesia_voice_id:
        missing.append("CARTESIA_VOICE_ID")
    if not settings.database_url:
        missing.append("DATABASE_URL")

    if missing:
        logger.critical(
            "Agent cannot start because required environment variable(s) are missing: %s",
            ", ".join(missing),
        )

    agents.cli.run_app(
        agents.WorkerOptions(
            entrypoint_fnc=entrypoint,
            agent_name=getattr(settings, "livekit_agent_name", "speakeasy"),
            ws_url=settings.livekit_url,
            api_key=settings.livekit_api_key,
            api_secret=settings.livekit_api_secret,
        )
    )
