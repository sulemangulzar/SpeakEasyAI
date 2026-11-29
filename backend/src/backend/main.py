from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.core.config import settings
from backend.core.database import check_db, dispose_db, init_db
from backend.routes import conversations, messages


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    await init_db()
    yield
    await dispose_db()


app = FastAPI(
    title="SpeakEasy AI",
    description="Demo backend for SpeakEasy AI voice conversations.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=getattr(
        settings, "cors_origin_list", ["http://localhost:3000", "http://localhost:5173"]
    ),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(conversations.router)
app.include_router(messages.router)


@app.get("/health", tags=["health"])
async def health() -> dict[str, object]:
    db_ok = await check_db()
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "disconnected",
    }
