"""HTTP hardening applied to every API response.

Kept dependency-free so it works on any ASGI host. The rate limiter is
per-process; run a single API worker or put a shared limiter at the edge if you
need a cluster-wide quota.
"""

from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from collections.abc import Callable

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse, Response

from backend.core.config import settings

logger = logging.getLogger("speakeasy.security")

_DOC_PATHS = ("/docs", "/redoc", "/openapi.json")


class SlidingWindowRateLimiter:
    def __init__(self, limit_per_minute: int) -> None:
        self.limit = limit_per_minute
        self.window_seconds = 60.0
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        hits = self._hits[key]
        while hits and hits[0] < cutoff:
            hits.popleft()
        if len(hits) >= self.limit:
            return False
        hits.append(now)
        # Opportunistic cleanup so long-running processes do not leak keys.
        if len(self._hits) > 10_000:
            for stale_key in [k for k, v in self._hits.items() if not v or v[-1] < cutoff]:
                self._hits.pop(stale_key, None)
        return True


def _client_key(request: Request) -> str:
    if settings.trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            # The left-most address is the original client as seen by the proxy.
            return forwarded.split(",", 1)[0].strip()
    return request.client.host if request.client else "unknown"


def _apply_headers(response: Response, *, is_docs: bool) -> None:
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault(
        "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
    )
    response.headers.setdefault("Cross-Origin-Resource-Policy", "same-site")
    response.headers.setdefault("Cache-Control", "no-store")

    if is_docs:
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self' https://cdn.jsdelivr.net; "
            "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "img-src 'self' data: https://fastapi.tiangolo.com",
        )
    else:
        response.headers.setdefault(
            "Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"
        )

    if settings.is_production:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )


def install_security_middleware(app: FastAPI) -> None:
    limiter = SlidingWindowRateLimiter(settings.rate_limit_per_minute)

    @app.middleware("http")
    async def security_middleware(
        request: Request, call_next: Callable[[Request], "Response"]
    ) -> Response:
        is_docs = request.url.path in _DOC_PATHS
        if request.method == "OPTIONS" or request.url.path == "/health" or is_docs:
            response = await call_next(request)
            _apply_headers(response, is_docs=is_docs)
            return response

        content_length = request.headers.get("content-length")
        if content_length:
            try:
                declared_size = int(content_length)
            except ValueError:
                return JSONResponse(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    content={"detail": "Invalid Content-Length header"},
                )
            if declared_size > settings.max_request_body_bytes:
                return JSONResponse(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    content={"detail": "Request body too large"},
                )

        if not limiter.allow(_client_key(request)):
            logger.warning(
                "rate limit exceeded for %s on %s", _client_key(request), request.url.path
            )
            response = JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Too many requests. Please slow down."},
                headers={"Retry-After": "60"},
            )
            _apply_headers(response, is_docs=False)
            return response

        response = await call_next(request)
        _apply_headers(response, is_docs=is_docs)
        return response
