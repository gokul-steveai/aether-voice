from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import StreamingResponse

from app.core.dependencies import get_chat_service
from app.core.rate_limit import rate_limit_chat
from app.core.security import Principal, get_current_principal, get_optional_principal
from app.schemas.chat import (
    ChatMessageResponse,
    ChatRequest,
    ChatResponse,
    ChatSessionResponse,
    ChatSessionUpdate,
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


@router.post(
    "/stream",
    dependencies=[Depends(rate_limit_chat)],
)
async def chat_stream_endpoint(
    request: ChatRequest,
    service: ChatService = Depends(get_chat_service),
    principal: Principal = Depends(get_optional_principal),
) -> StreamingResponse:
    return StreamingResponse(
        service.stream_message(
            request.message,
            request.session_id,
            owner_id=principal.id,
            is_admin=principal.role == "admin",
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/sessions", response_model=list[ChatSessionResponse])
async def list_sessions(
    limit: int = Query(default=50, ge=1, le=100),
    service: ChatService = Depends(get_chat_service),
    principal: Principal = Depends(get_optional_principal),
) -> list[ChatSessionResponse]:
    """List chat sessions owned by the current principal (or all for admins)."""
    return await service.list_sessions(
        owner_id=principal.id,
        is_admin=principal.role == "admin",
        limit=limit,
    )


@router.get(
    "/sessions/{session_id}/messages",
    response_model=list[ChatMessageResponse],
)
async def list_session_messages(
    session_id: str,
    limit: int = Query(default=100, ge=1, le=200),
    service: ChatService = Depends(get_chat_service),
    principal: Principal = Depends(get_optional_principal),
) -> list[ChatMessageResponse]:
    return await service.get_session_messages(
        session_id,
        owner_id=principal.id,
        is_admin=principal.role == "admin",
        limit=limit,
    )


@router.patch(
    "/sessions/{session_id}",
    response_model=ChatSessionResponse,
)
async def rename_session(
    session_id: str,
    payload: ChatSessionUpdate,
    service: ChatService = Depends(get_chat_service),
    principal: Principal = Depends(get_current_principal),
) -> ChatSessionResponse:
    return await service.rename_session(
        session_id,
        payload.title,
        owner_id=principal.id,
        is_admin=principal.role == "admin",
    )


@router.delete(
    "/sessions/{session_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_session(
    session_id: str,
    service: ChatService = Depends(get_chat_service),
    principal: Principal = Depends(get_current_principal),
) -> None:
    await service.delete_session(
        session_id,
        owner_id=principal.id,
        is_admin=principal.role == "admin",
    )
