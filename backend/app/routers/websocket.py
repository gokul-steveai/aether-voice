from __future__ import annotations

from fastapi import APIRouter, Depends, Query, WebSocket

from app.core.config import settings
from app.core.dependencies import get_stt_service, get_tts_service
from app.core.exceptions import RateLimitAppError, UnauthorizedAppError
from app.core.rate_limit import chat_rate_limiter
from app.core.security import Principal, decode_access_token
from app.services.stt_service import STTServiceProtocol
from app.services.tts_service import TTSServiceProtocol
from app.services.voice_session import VoiceSession

router = APIRouter(prefix="/api/ws", tags=["websocket"])


def _is_ws_origin_allowed(origin: str | None) -> bool:
    if not origin:
        return True
    allowed = {o.rstrip("/") for o in settings.cors_origins}
    return origin.rstrip("/") in allowed


@router.websocket("/voice")
async def voice_websocket(
    websocket: WebSocket,
    token: str | None = Query(default=None),
    stt: STTServiceProtocol = Depends(get_stt_service),
    tts: TTSServiceProtocol = Depends(get_tts_service),
) -> None:
    if not _is_ws_origin_allowed(websocket.headers.get("origin")):
        await websocket.close(code=1008, reason="Origin not allowed")
        return

    client_host = websocket.client.host if websocket.client else "unknown"
    try:
        chat_rate_limiter.check(client_host)
    except RateLimitAppError:
        await websocket.close(code=1008, reason="Rate limit exceeded")
        return

    principal = Principal(id="anonymous", role="guest")
    if token:
        try:
            principal = decode_access_token(token)
        except UnauthorizedAppError:
            await websocket.close(code=1008, reason="Invalid authentication token")
            return

    await VoiceSession(
        websocket,
        stt=stt,
        tts=tts,
        owner_id=principal.id,
        is_admin=principal.role == "admin",
    ).run()
