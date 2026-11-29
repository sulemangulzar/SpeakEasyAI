"""Server-side LiveKit tokens. The API secret never leaves the backend."""

from __future__ import annotations

import json
from datetime import timedelta

from livekit import api

from backend.core.config import settings
from backend.models import Conversation
from backend.schemas.conversation import TokenResponse

TOKEN_TTL_SECONDS = 3600


def create_room_token(
    conversation: Conversation,
    *,
    identity: str = "student",
    ttl_seconds: int = TOKEN_TTL_SECONDS,
) -> TokenResponse:
    """Token for the browser, plus the dispatch that sends the agent in.

    The conversation id travels as job metadata, which is how the agent knows
    which history to load. `agent_name` must match the worker's
    `WorkerOptions(agent_name=...)`.
    """
    dispatch_metadata = json.dumps({"conversation_id": str(conversation.id)})

    token = (
        api.AccessToken(settings.livekit_api_key, settings.livekit_api_secret)
        .with_identity(identity)
        .with_name(identity)
        .with_ttl(timedelta(seconds=ttl_seconds))
        .with_grants(
            api.VideoGrants(
                room_join=True,
                room=conversation.room_name,
                can_publish=True,
                can_subscribe=True,
                can_publish_data=True,
            )
        )
        .with_room_config(
            api.RoomConfiguration(
                agents=[
                    api.RoomAgentDispatch(
                        agent_name=getattr(settings, "livekit_agent_name", "speakeasy"),
                        metadata=dispatch_metadata,
                    )
                ]
            )
        )
        .to_jwt()
    )

    return TokenResponse(
        token=token,
        url=settings.livekit_url,
        room_name=conversation.room_name,
        identity=identity,
        conversation_id=conversation.id,
        expires_in=ttl_seconds,
    )
