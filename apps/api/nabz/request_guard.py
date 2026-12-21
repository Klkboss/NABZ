"""Local demonstration request controls, ahead of FastAPI body parsing."""

from collections import deque
from math import ceil
from time import monotonic

from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from nabz.assist.schemas import MAX_AUDIO_BASE64
from nabz.config import Settings

AUDIO_PATH = "/api/v1/ai/transcribe"
LIMITS = {
    "/api/v1/sessions": 300,
    "/api/v1/triage/turn": 600,
    "/api/v1/ai/extract": 180,
    "/api/v1/ai/transcribe/demo": 120,
    AUDIO_PATH: 30,
    "/api/v1/ai/speech": 120,
    "/api/v1/asha/sync": 120,
    "/api/v1/research/sample": 120,
    "other": 120,
}


class RequestGuard:
    """Bound payloads and fixed, process-local POST budgets for the local demo."""

    def __init__(self, app: ASGIApp, settings: Settings) -> None:
        self.app = app
        self.limits = LIMITS.copy()
        if settings.ai_provider == "gemini":
            self.limits["/api/v1/ai/extract"] = 30
        if settings.speech_provider == "sarvam":
            self.limits["/api/v1/ai/speech"] = 30
        self.requests: dict[str, deque[float]] = {key: deque() for key in self.limits}

    async def reject(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
        status: int,
        detail: str,
        retry: int | None = None,
    ) -> None:
        headers = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}
        if retry is not None:
            headers["Retry-After"] = str(retry)
        await JSONResponse({"detail": detail}, status_code=status, headers=headers)(
            scope, receive, send
        )

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] != "POST":
            await self.app(scope, receive, send)
            return
        headers = Headers(scope=scope)
        origin = headers.get("origin")
        expected_origin = f"{scope['scheme']}://{headers.get('host', '')}"
        if headers.get("sec-fetch-site") == "cross-site" or (
            origin is not None and origin != expected_origin
        ):
            await self.reject(scope, receive, send, 403, "Cross-origin write denied")
            return
        path = scope["path"]
        limit = MAX_AUDIO_BASE64 + 2048 if path == AUDIO_PATH else 32768
        if path == "/api/v1/asha/sync":
            limit = 24000
        if path == "/api/v1/ai/extract":
            limit = 8192
        length = headers.get("content-length")
        if length is not None:
            if not length.isascii() or not length.isdecimal() or len(length) > 12:
                await self.reject(scope, receive, send, 400, "Invalid request length")
                return
            if int(length) > limit:
                await self.reject(scope, receive, send, 413, "Request too large")
                return
        bucket = path if path in self.requests else "other"
        now = monotonic()
        timestamps = self.requests[bucket]
        while timestamps and timestamps[0] <= now - 60:
            timestamps.popleft()
        if len(timestamps) >= self.limits[bucket]:
            await self.reject(
                scope,
                receive,
                send,
                429,
                "Local demonstration request limit reached",
                max(1, ceil(60 - (now - timestamps[0]))),
            )
            return
        timestamps.append(now)
        # The audio route already streams with an equivalent hard byte limit.
        if path == AUDIO_PATH:
            await self.app(scope, receive, send)
            return
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > limit:
                await self.reject(scope, receive, send, 413, "Request too large")
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break
        delivered = False

        async def replay() -> Message:
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await self.app(scope, replay, send)
