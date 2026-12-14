from fastapi import APIRouter, Depends, Query

from app.core.dependencies import get_chat_repository, get_chat_service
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


@router.post(
    "",
    response_model=ChatResponse,
    dependencies=[Depends(rate_limit_chat)],
)
async def chat_endpoint(
    request: ChatRequest,
    service: ChatService = Depends(get_chat_service),
    principal: Principal = Depends(get_optional_principal),
) -> ChatResponse:
    return await service.send_message(
        request.message,
        request.session_id,
        owner_id=principal.id,
        is_admin=principal.role == "admin",
    )


@router.get("/sessions", response_model=list[ChatSessionResponse])
async def list_sessions(
    limit: int = Query(default=50, ge=1, le=100),
    repo: ChatRepository = Depends(get_chat_repository),
    principal: Principal = Depends(get_optional_principal),
) -> list[ChatSessionResponse]:
    owner_filter = None if principal.role == "admin" else principal.id
    sessions = await repo.list_sessions(owner_id=owner_filter, limit=limit)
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
    principal: Principal = Depends(get_optional_principal),
) -> list[ChatMessageResponse]:
    owner_filter = None if principal.role == "admin" else principal.id
    session = await repo.get_session_by_identifier(session_id, owner_id=owner_filter)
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
