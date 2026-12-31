"""ASGI security headers and rate-limiting middleware.

The rate limiter is keyed by the client host only in memory. The host, request
headers, and request bodies are never logged or persisted. A Redis-backed
limiter can later implement the same :class:`RateLimiter` interface without
changing routes or middleware.
"""

from __future__ import annotations

import math
import threading
import time
from abc import ABC, abstractmethod
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass

from starlette.datastructures import MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

SECURITY_HEADERS: tuple[tuple[str, str], ...] = (
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "strict-origin-when-cross-origin"),
    ("Permissions-Policy", "geolocation=(), camera=()"),
    ("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"),
)

RATE_LIMIT_MESSAGE = "Too many requests. Please retry later."


@dataclass(frozen=True)
class RateLimitDecision:
    """Outcome of one rate-limit check."""

    allowed: bool
    retry_after_seconds: int = 0


class RateLimiter(ABC):
    """Minimal interface shared by in-memory and future Redis-backed limiters."""

    @abstractmethod
    def check(self, key: str) -> RateLimitDecision:
        """Record one request for ``key`` and return whether it is allowed."""

    @abstractmethod
    def reset(self) -> None:
        """Clear all counters. Intended for tests and administrative resets."""


class InMemorySlidingWindowRateLimiter(RateLimiter):
    """Sliding-window limiter storing request timestamps per client host.

    A request is allowed while fewer than ``limit`` timestamps fall inside the
    trailing ``window_seconds``. When denied, ``retry_after_seconds`` is the
    time until the oldest timestamp leaves the window.
    """

    def __init__(
        self,
        limit: int,
        window_seconds: float = 60.0,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if limit < 1:
            raise ValueError("Rate limit must be at least 1")
        if window_seconds <= 0:
            raise ValueError("Rate-limit window must be positive")
        self.limit = limit
        self.window_seconds = window_seconds
        self._clock = clock
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def check(self, key: str) -> RateLimitDecision:
        with self._lock:
            now = self._clock()
            cutoff = now - self.window_seconds
            hits = self._hits.setdefault(key, deque())
            while hits and hits[0] <= cutoff:
                hits.popleft()
            if len(hits) >= self.limit:
                wait = hits[0] + self.window_seconds - now
                return RateLimitDecision(
                    allowed=False, retry_after_seconds=max(1, math.ceil(wait))
                )
            hits.append(now)
            return RateLimitDecision(allowed=True, retry_after_seconds=0)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class SecurityHeadersMiddleware:
    """Attach the baseline security headers to every HTTP response."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for name, value in SECURITY_HEADERS:
                    headers[name] = value
                if "cache-control" not in (name.lower() for name in headers.keys()):
                    headers["Cache-Control"] = "no-store"
            await send(message)

        await self.app(scope, receive, send_with_headers)


class RateLimitMiddleware:
    """Reject requests that exceed the configured per-host limit with HTTP 429."""

    def __init__(self, app: ASGIApp, limiter: RateLimiter) -> None:
        self.app = app
        self.limiter = limiter

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        # CORS preflight requests do not run application logic and must not burn
        # a citizen's request budget.
        if scope.get("method") == "OPTIONS":
            await self.app(scope, receive, send)
            return
        client = scope.get("client")
        host = client[0] if isinstance(client, tuple) and client else "unknown"
        decision = self.limiter.check(host)
        if decision.allowed:
            await self.app(scope, receive, send)
            return
        response = JSONResponse(
            status_code=429,
            content={"detail": RATE_LIMIT_MESSAGE},
            headers={"Retry-After": str(decision.retry_after_seconds)},
        )
        await response(scope, receive, send)


__all__ = [
    "InMemorySlidingWindowRateLimiter",
    "RATE_LIMIT_MESSAGE",
    "RateLimitDecision",
    "RateLimiter",
    "RateLimitMiddleware",
    "SECURITY_HEADERS",
    "SecurityHeadersMiddleware",
]
