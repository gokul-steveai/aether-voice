from __future__ import annotations

from fastapi import APIRouter, Depends, WebSocket

from app.core.dependencies import get_stt_service, get_tts_service
from app.services.stt_service import STTServiceProtocol
from app.services.tts_service import TTSServiceProtocol
from app.services.voice_session import VoiceSession

router = APIRouter(prefix="/api/ws", tags=["websocket"])


@router.websocket("/voice")
async def voice_websocket(
    websocket: WebSocket,
    stt: STTServiceProtocol = Depends(get_stt_service),
    tts: TTSServiceProtocol = Depends(get_tts_service),
) -> None:
    await VoiceSession(websocket, stt=stt, tts=tts).run()
