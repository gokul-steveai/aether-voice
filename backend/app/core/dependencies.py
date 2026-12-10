from functools import lru_cache

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.repositories.chat_repository import ChatRepository
from app.services.auth_service import AuthService
from app.services.chat_service import ChatService
from app.services.rag_service import ChromaRAGService, RAGServiceProtocol
from app.services.speech_service import SpeechService
from app.services.stt_service import FasterWhisperSTTService, STTServiceProtocol
from app.services.tts_service import PiperTTSService, TTSServiceProtocol


@lru_cache(maxsize=1)
def get_rag_service() -> RAGServiceProtocol:
    return ChromaRAGService()


@lru_cache(maxsize=1)
def get_stt_service() -> STTServiceProtocol:
    return FasterWhisperSTTService()


@lru_cache(maxsize=1)
def get_tts_service() -> TTSServiceProtocol:
    return PiperTTSService()


@lru_cache(maxsize=1)
def get_auth_service() -> AuthService:
    return AuthService()


def get_chat_repository(
    db: AsyncSession = Depends(get_session),
) -> ChatRepository:
    return ChatRepository(db)


def get_chat_service(
    repo: ChatRepository = Depends(get_chat_repository),
) -> ChatService:
    return ChatService(repo)


def get_speech_service(
    stt: STTServiceProtocol = Depends(get_stt_service),
    tts: TTSServiceProtocol = Depends(get_tts_service),
) -> SpeechService:
    return SpeechService(stt=stt, tts=tts)
