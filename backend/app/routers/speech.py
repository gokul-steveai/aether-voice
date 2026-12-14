from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile

from app.core.dependencies import get_speech_service
from app.core.rate_limit import rate_limit_chat
from app.schemas.speech import STTResponse, TTSRequest
from app.services.speech_service import SpeechService

router = APIRouter(prefix="/api", tags=["speech"])


@router.post(
    "/stt",
    response_model=STTResponse,
    dependencies=[Depends(rate_limit_chat)],
)
async def speech_to_text(
    file: UploadFile = File(...),
    language: str = Form("en"),
    service: SpeechService = Depends(get_speech_service),
) -> STTResponse:
    return await service.transcribe_upload(file, language=language)


@router.post("/tts", dependencies=[Depends(rate_limit_chat)])
async def text_to_speech(
    req: TTSRequest,
    service: SpeechService = Depends(get_speech_service),
) -> Response:
    audio_bytes = await service.synthesize_speech(req)
    return Response(
        content=audio_bytes,
        media_type="audio/wav",
        headers={"Content-Disposition": 'inline; filename="speech.wav"'},
    )
