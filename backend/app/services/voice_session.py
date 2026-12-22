from __future__ import annotations

import base64
import binascii
import json
import logging
import uuid
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState

from app.core.database import async_session_maker
from app.repositories.chat_repository import ChatRepository
from app.services.chat_service import ChatService
from app.services.stt_service import STTServiceProtocol
from app.services.tts_service import TTSServiceProtocol

logger = logging.getLogger(__name__)

MAX_WS_AUDIO_BYTES = 10 * 1024 * 1024  # 10 MB per utterance


class VoiceSession:
    def __init__(
        self,
        websocket: WebSocket,
        stt: STTServiceProtocol,
        tts: TTSServiceProtocol,
        *,
        owner_id: str = "anonymous",
        is_admin: bool = False,
    ) -> None:
        self._websocket = websocket
        self._stt = stt
        self._tts = tts
        self._owner_id = owner_id
        self._is_admin = is_admin
        self.session_id = f"voice_{uuid.uuid4().hex}"
        self._audio_buffer: list[bytes] = []
        self._buffered_bytes = 0

    async def send_message(self, data: dict[str, Any]) -> None:
        if self._websocket.client_state == WebSocketState.CONNECTED:
            await self._websocket.send_json(data)

    async def send_status(self, state: str) -> None:
        await self.send_message({"type": "status", "state": state})

    async def send_error(self, error: str) -> None:
        await self.send_message({"type": "error", "message": error})

    async def handle_text_message(self, content: str) -> None:
        await self.send_status("thinking")
        try:
            async with async_session_maker() as db:
                chat_service = ChatService(ChatRepository(db))
                response = await chat_service.send_message(
                    content,
                    session_id=self.session_id,
                    owner_id=self._owner_id,
                    is_admin=self._is_admin,
                )
        except Exception:
            logger.exception("Voice agent response failed")
            await self.send_error("Failed to generate assistant response")
            await self.send_status("idle")
            return

        await self.send_message(
            {
                "type": "response_chunk",
                "text": response.message,
                "citations": [c.model_dump() for c in response.citations],
            }
        )
        await self.send_status("speaking")
        try:
            audio_bytes = await self._tts.synthesize(response.message)
        except Exception:
            logger.exception("Voice TTS synthesis failed")
            await self.send_error("Failed to synthesize assistant audio")
            await self.send_status("idle")
            return
        encoded = base64.b64encode(audio_bytes).decode("ascii")
        await self.send_message({"type": "audio_chunk", "data": encoded})
        await self.send_status("idle")

    async def handle_audio_chunk(self, audio_data: bytes) -> None:
        if self._buffered_bytes + len(audio_data) > MAX_WS_AUDIO_BYTES:
            self._audio_buffer.clear()
            self._buffered_bytes = 0
            await self.send_error("Audio buffer exceeded 10 MB limit")
            return
        self._audio_buffer.append(audio_data)
        self._buffered_bytes += len(audio_data)

    async def process_transcription(self) -> None:
        if not self._audio_buffer:
            return

        await self.send_status("listening")
        combined_audio = b"".join(self._audio_buffer)
        self._audio_buffer.clear()
        self._buffered_bytes = 0

        try:
            transcript = await self._stt.transcribe(combined_audio)
        except ValueError as err:
            await self.send_error(f"Invalid audio: {err}")
            await self.send_status("idle")
            return
        except Exception:
            logger.exception("Voice STT transcription failed")
            await self.send_error("Failed to transcribe audio")
            await self.send_status("idle")
            return

        await self.send_message({"type": "transcript", "text": transcript})
        if transcript:
            await self.handle_text_message(transcript)
        else:
            await self.send_status("idle")

    async def handle_payload(self, data: object) -> None:
        if not isinstance(data, dict):
            await self.send_error("Message payload must be a JSON object")
            return

        msg_type = data.get("type")
        if msg_type == "audio_chunk":
            encoded_audio = data.get("data", "")
            if not isinstance(encoded_audio, str):
                await self.send_error("Audio data must be a base64 string")
                return
            try:
                audio_bytes = base64.b64decode(encoded_audio, validate=True)
            except (binascii.Error, ValueError):
                await self.send_error("Invalid base64 audio data")
                return
            await self.handle_audio_chunk(audio_bytes)
        elif msg_type == "text_message":
            content = str(data.get("content", "")).strip()
            if content:
                await self.handle_text_message(content)
        elif msg_type == "end_stream":
            await self.process_transcription()

    async def run(self) -> None:
        await self._websocket.accept()
        logger.info("Voice WebSocket connected: %s", self.session_id)
        try:
            while self._websocket.client_state == WebSocketState.CONNECTED:
                try:
                    data = await self._websocket.receive_json()
                except WebSocketDisconnect:
                    raise
                except (json.JSONDecodeError, ValueError):
                    await self.send_error("Invalid JSON payload")
                    continue
                await self.handle_payload(data)
        except WebSocketDisconnect:
            logger.info("Voice WebSocket disconnected: %s", self.session_id)
        finally:
            logger.info("Voice WebSocket cleaned up: %s", self.session_id)
