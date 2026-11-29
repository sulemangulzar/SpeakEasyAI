"""Async SQLAlchemy engine, session factory, and declarative base."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator

from sqlalchemy import text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from backend.core.config import settings

logger = logging.getLogger("speakeasy.db")

_LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}
_UNSUPPORTED_PG_PARAMS = {"sslmode", "ssl", "channel_binding", "target_session_attrs"}


class Base(DeclarativeBase):
    pass


def _normalize_database_url(
    raw_url: str, *, verify_ssl: bool = False
) -> tuple[URL, dict[str, object]]:
    """Accept Supabase/libpq URLs and return asyncpg-safe engine arguments."""
    url = make_url(raw_url)
    connect_args: dict[str, object] = {}

    if url.drivername in {"postgres", "postgresql"}:
        url = url.set(drivername="postgresql+asyncpg")

    if url.drivername == "postgresql+asyncpg":
        query = dict(url.query)
        for key in list(query):
            if key in _UNSUPPORTED_PG_PARAMS:
                query.pop(key)

        # Managed PostgreSQL (Supabase, Neon, Render) requires TLS for remote
        # connections; libpq's `sslmode` is not an asyncpg connect argument.
        # "require" encrypts the connection without certificate verification,
        # which is what Supabase's pooler needs on networks where its chain is
        # not trusted. Set DB_SSL_VERIFY=true to enforce full verification.
        if url.host and url.host not in _LOCAL_HOSTS:
            connect_args["ssl"] = True if verify_ssl else "require"

        # Transaction poolers (Supabase port 6543) cannot use prepared statements.
        if url.port == 6543:
            connect_args["statement_cache_size"] = 0

        url = url.set(query=query)

    return url, connect_args


_database_url, _connect_args = _normalize_database_url(
    settings.database_url, verify_ssl=settings.db_ssl_verify
)

engine = create_async_engine(
    _database_url,
    echo=settings.db_echo,
    pool_pre_ping=True,
    connect_args=_connect_args,
)

SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency: one session per request."""
    async with SessionLocal() as session:
        yield session


async def init_db() -> None:
    """Create tables if they do not exist yet."""
    from backend import models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("database schema ready")


async def check_db() -> bool:
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True
    except Exception as exc:  # noqa: BLE001 - health check must not raise
        logger.warning("database health check failed: %s", exc)
        return False


async def dispose_db() -> None:
    await engine.dispose()
