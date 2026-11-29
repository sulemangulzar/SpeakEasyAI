from __future__ import annotations

import os
import uuid
from collections.abc import AsyncIterator

import pytest
import pytest_asyncio
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

# Provide dummy env vars before importing backend.main / settings
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("LIVEKIT_URL", "wss://test.livekit.cloud")
os.environ.setdefault("LIVEKIT_API_KEY", "test-api-key")
os.environ.setdefault("LIVEKIT_API_SECRET", "test-api-secret-at-least-32-chars-long")
os.environ.setdefault("GROQ_API_KEY", "test-groq-key")
os.environ.setdefault("CARTESIA_API_KEY", "test-cartesia-key")
os.environ.setdefault("CARTESIA_VOICE_ID", "test-voice-id")

from backend.core import database as db_module  # noqa: E402
from backend.core.database import Base, get_db  # noqa: E402
from backend.main import app  # noqa: E402
from backend.services import memory_service  # noqa: E402


@pytest_asyncio.fixture()
async def test_session_factory(
    monkeypatch: pytest.MonkeyPatch,
) -> AsyncIterator[async_sessionmaker[AsyncSession]]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async def _override_get_db() -> AsyncIterator[AsyncSession]:
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db
    monkeypatch.setattr(db_module, "SessionLocal", factory)
    monkeypatch.setattr(memory_service, "SessionLocal", factory)

    async def _ok_check_db() -> bool:
        return True

    monkeypatch.setattr("backend.main.check_db", _ok_check_db)

    try:
        yield factory
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()


@pytest.fixture()
def client(test_session_factory: async_sessionmaker[AsyncSession]) -> TestClient:
    return TestClient(app)


def test_health(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "database": "connected"}


def test_conversation_lifecycle_and_token(client: TestClient) -> None:
    # Create
    create_resp = client.post("/api/conversations")
    assert create_resp.status_code == 201
    conv = create_resp.json()
    conv_id = conv["id"]
    assert conv["status"] == "active"
    assert conv["room_name"]

    # List
    list_resp = client.get("/api/conversations")
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1

    # Get
    get_resp = client.get(f"/api/conversations/{conv_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == conv_id

    # Token
    token_resp = client.post(f"/api/conversations/{conv_id}/token")
    assert token_resp.status_code == 200
    token_data = token_resp.json()
    assert token_data["token"]
    assert token_data["url"] == "wss://test.livekit.cloud"
    assert token_data["room_name"] == conv["room_name"]

    # End
    end_resp = client.post(
        f"/api/conversations/{conv_id}/end",
        json={"summary": "Student practiced past tense."},
    )
    assert end_resp.status_code == 200
    assert end_resp.json()["status"] == "completed"
    assert end_resp.json()["ended_at"] is not None
    assert end_resp.json()["summary"] == "Student practiced past tense."

    # Delete
    del_resp = client.delete(f"/api/conversations/{conv_id}")
    assert del_resp.status_code == 204
    assert client.get(f"/api/conversations/{conv_id}").status_code == 404


@pytest.mark.asyncio
async def test_memory_isolation_and_ordering(
    client: TestClient,
    test_session_factory: async_sessionmaker[AsyncSession],
) -> None:
    c1 = uuid.UUID(client.post("/api/conversations").json()["id"])
    c2 = uuid.UUID(client.post("/api/conversations").json()["id"])

    await memory_service.add_user_message(c1, "Yesterday I went to the market.")
    await memory_service.add_assistant_message(c1, "That sounds nice! What did you buy?")
    await memory_service.add_user_message(c1, "I bought some apples.")

    await memory_service.add_user_message(c2, "Hello from conversation two.")

    ctx1 = await memory_service.get_recent_context(c1)
    ctx2 = await memory_service.get_recent_context(c2)

    assert [m["content"] for m in ctx1] == [
        "Yesterday I went to the market.",
        "That sounds nice! What did you buy?",
        "I bought some apples.",
    ]
    assert [m["content"] for m in ctx2] == ["Hello from conversation two."]

    # Also verify HTTP messages endpoint returns them in sequence order
    msgs_resp = client.get(f"/api/conversations/{c1}/messages")
    assert msgs_resp.status_code == 200
    items = msgs_resp.json()["items"]
    assert [i["sequence_number"] for i in items] == [1, 2, 3]
