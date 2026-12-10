from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.exceptions import NotFoundAppError
from app.core.rate_limit import rate_limit_chat
from app.core.security import Principal, get_optional_principal
from app.repositories.chat_repository import ChatRepository
from app.schemas.chat import (
    ChatMessageResponse,
    ChatRequest,
    ChatResponse,
    ChatSessionResponse,
)
from app.services.chat_service import ChatService

router = APIRouter(prefix="/api/chat", tags=["Chat"])


def get_chat_repository(db: AsyncSession = Depends(get_session)) -> ChatRepository:
    return ChatRepository(db)


def get_chat_service(repo: ChatRepository = Depends(get_chat_repository)) -> ChatService:
    return ChatService(repo)


@router.post(
    "",
    response_model=ChatResponse,
    dependencies=[Depends(rate_limit_chat)],
)
async def chat_endpoint(
    request: ChatRequest,
    service: ChatService = Depends(get_chat_service),
    _: Principal = Depends(get_optional_principal),
) -> ChatResponse:
    return await service.send_message(request.message, request.session_id)


@router.get("/sessions", response_model=list[ChatSessionResponse])
async def list_sessions(
    limit: int = Query(default=50, ge=1, le=100),
    repo: ChatRepository = Depends(get_chat_repository),
) -> list[ChatSessionResponse]:
    sessions = await repo.list_sessions(limit=limit)
    return [
        ChatSessionResponse(
            id=s.id,
            title=s.title,
            created_at=s.created_at,
        )
        for s in sessions
        if s.id is not None
    ]


@router.get(
    "/sessions/{session_id}/messages",
    response_model=list[ChatMessageResponse],
)
async def list_session_messages(
    session_id: str,
    limit: int = Query(default=100, ge=1, le=200),
    repo: ChatRepository = Depends(get_chat_repository),
) -> list[ChatMessageResponse]:
    session = await repo.get_session_by_identifier(session_id)
    if session is None or session.id is None:
        raise NotFoundAppError(f"Session '{session_id}' not found")
    rows = await repo.get_recent_messages(session.id, limit=limit)
    return [
        ChatMessageResponse(
            id=row.id,
            session_id=row.session_id,
            role=row.role,
            content=row.content,
            created_at=row.created_at,
        )
        for row in rows
        if row.id is not None
    ]
