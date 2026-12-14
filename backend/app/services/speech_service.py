from __future__ import annotations

import logging

from fastapi import UploadFile

from app.core.config import settings
from app.core.exceptions import UpstreamServiceAppError, ValidationAppError
from app.schemas.speech import STTResponse, TTSRequest
from app.services.storage import read_upload_chunks
from app.services.stt_service import STTServiceProtocol
from app.services.tts_service import TTSServiceProtocol

logger = logging.getLogger(__name__)


class SpeechService:
    def __init__(
        self,
        stt: STTServiceProtocol,
        tts: TTSServiceProtocol,
    ) -> None:
        self._stt = stt
        self._tts = tts

    async def transcribe_upload(
        self,
        file: UploadFile,
        language: str,
    ) -> STTResponse:
        if not file.filename:
            raise ValidationAppError("Audio file is required")

        max_mb = settings.MAX_AUDIO_UPLOAD_BYTES // (1024 * 1024)
        chunks = await read_upload_chunks(
            file, settings.MAX_AUDIO_UPLOAD_BYTES, f"{max_mb} MB"
        )
        audio_bytes = b"".join(chunks)
        if not audio_bytes:
            raise ValidationAppError("Audio file is empty")

        try:
            transcript = await self._stt.transcribe(audio_bytes, language=language)
        except ValueError as err:
            raise ValidationAppError(f"Invalid audio format: {err}") from err
        except Exception as err:
            logger.exception("STT processing failed")
            raise UpstreamServiceAppError(
                "Speech-to-Text transcription failed"
            ) from err

        return STTResponse(transcript=transcript, language=language)

    async def synthesize_speech(self, req: TTSRequest) -> bytes:
        try:
            return await self._tts.synthesize(
                req.text,
                voice=req.voice,
                speed=req.speed or 1.0,
            )
        except ValueError as err:
            raise ValidationAppError(str(err)) from err
        except Exception as err:
            logger.exception("TTS processing failed")
            raise UpstreamServiceAppError("Text-to-Speech synthesis failed") from err
