import asyncio
import json
import logging
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from typing import Any

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, ToolMessage

from app.agent.graph import agent_graph
from app.agent.state import AgentState
from app.core.config import settings
from app.core.exceptions import NotFoundAppError, UpstreamServiceAppError
from app.models.chat import ChatMessage, ChatSession
from app.repositories.chat_repository import ChatRepository
from app.schemas.chat import (
    ChatMessageResponse,
    ChatResponse,
    ChatSessionResponse,
    SourceCitation,
)

logger = logging.getLogger(__name__)

_FALLBACK_RESPONSE = "I'm sorry, I couldn't generate a response."


def _to_langchain_messages(rows: list[Any], max_chars: int) -> list[BaseMessage]:
    selected: list[BaseMessage] = []
    total_chars = 0
    for row in reversed(rows):
        content = str(row.content or "")
        if total_chars + len(content) > max_chars:
            if not selected and max_chars > 0:
                content = content[-max_chars:]
            else:
                break
        if row.role == "user":
            selected.append(HumanMessage(content=content))
        elif row.role == "assistant":
            selected.append(AIMessage(content=content))
        else:
            continue
        total_chars += len(content)
    selected.reverse()
    return selected


def _extract_ai_text(messages: list[BaseMessage]) -> str:
    for msg in reversed(messages):
        if isinstance(msg, AIMessage) and msg.content:
            if isinstance(msg.content, str):
                return msg.content
            if isinstance(msg.content, list):
                return "".join(
                    item if isinstance(item, str) else "" for item in msg.content
                )
    return _FALLBACK_RESPONSE


def _collect_citations(
    artifacts: Any,
    citations: list[SourceCitation],
    seen_urls: set[str],
) -> None:
    if not isinstance(artifacts, list):
        return
    for item in artifacts:
        if not isinstance(item, dict):
            continue
        url = item.get("url")
        if not isinstance(url, str) or not url or url in seen_urls:
            continue
        seen_urls.add(url)
        citations.append(
            SourceCitation(
                source=str(item.get("source") or url),
                url=url,
                title=str(item["title"]) if item.get("title") else None,
            )
        )


def _extract_url_citations(messages: list[BaseMessage]) -> list[SourceCitation]:
    citations: list[SourceCitation] = []
    seen_urls: set[str] = set()
    for msg in messages:
        if isinstance(msg, ToolMessage):
            _collect_citations(msg.artifact, citations, seen_urls)
    return citations


def _format_sse(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


def _extract_chunk_text(chunk: Any) -> str:
    content = getattr(chunk, "content", None)
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(item if isinstance(item, str) else "" for item in content)
    return ""


class ChatService:
    def __init__(self, repo: ChatRepository) -> None:
        self._repo = repo

    async def _prepare_agent_turn(
        self,
        message: str,
        session_id: str | None,
        owner_id: str,
        is_admin: bool,
    ) -> tuple[ChatSession, int, list[BaseMessage], AgentState]:
        session = await self._repo.get_or_create_session(
            session_id, owner_id=owner_id, is_admin=is_admin
        )
        if session.id is None:
            raise RuntimeError("Persisted session missing primary key")

        history_rows = await self._repo.get_recent_messages(
            session.id, limit=settings.MAX_HISTORY_MESSAGES
        )
        history = _to_langchain_messages(
            history_rows, max_chars=settings.MAX_HISTORY_CHARS
        )
        initial_state = AgentState(messages=[*history, HumanMessage(content=message)])
        return session, session.id, history, initial_state

    async def _get_owned_session(
        self,
        session_id: str,
        owner_id: str,
        is_admin: bool,
    ) -> ChatSession:
        owner_filter = None if is_admin else owner_id
        session = await self._repo.get_session_by_identifier(
            session_id, owner_id=owner_filter
        )
        if session is None or session.id is None:
            raise NotFoundAppError(f"Session '{session_id}' not found")
        return session

    async def list_sessions(
        self, owner_id: str, is_admin: bool, limit: int = 50
    ) -> list[ChatSessionResponse]:
        owner_filter = None if is_admin else owner_id
        sessions = await self._repo.list_sessions(owner_id=owner_filter, limit=limit)
        return [
            ChatSessionResponse(id=s.id, title=s.title, created_at=s.created_at)
            for s in sessions
            if s.id is not None
        ]

    async def get_session_messages(
        self, session_id: str, owner_id: str, is_admin: bool, limit: int = 100
    ) -> list[ChatMessageResponse]:
        session = await self._get_owned_session(session_id, owner_id, is_admin)
        if session.id is None:
            raise NotFoundAppError(f"Session '{session_id}' not found")
        rows: list[ChatMessage] = await self._repo.get_recent_messages(
            session.id, limit=limit
        )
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

    async def rename_session(
        self, session_id: str, title: str, owner_id: str, is_admin: bool
    ) -> ChatSessionResponse:
        session = await self._get_owned_session(session_id, owner_id, is_admin)
        updated = await self._repo.rename_session(session, title)
        if updated.id is None:
            raise RuntimeError("Updated session missing primary key")
        return ChatSessionResponse(
            id=updated.id, title=updated.title, created_at=updated.created_at
        )

    async def delete_session(
        self, session_id: str, owner_id: str, is_admin: bool
    ) -> None:
        session = await self._get_owned_session(session_id, owner_id, is_admin)
        await self._repo.delete_session(session)

    async def send_message(
        self,
        message: str,
        session_id: str | None = None,
        owner_id: str = "anonymous",
        is_admin: bool = False,
    ) -> ChatResponse:
        session, persisted_id, history, initial_state = await self._prepare_agent_turn(
            message, session_id, owner_id, is_admin
        )

        try:
            result = await agent_graph.ainvoke(
                initial_state,
                config={"recursion_limit": settings.AGENT_RECURSION_LIMIT},
            )
        except Exception as e:
            logger.exception("Agent invocation failed")
            raise UpstreamServiceAppError(
                "Failed to generate response from AI agent"
            ) from e

        all_messages: list[BaseMessage] = result.get("messages", [])
        turn_messages = all_messages[len(history) + 1 :]
        ai_response = _extract_ai_text(turn_messages or all_messages)
        citations = _extract_url_citations(turn_messages)
        await self._repo.add_exchange(persisted_id, message, ai_response)

        return ChatResponse(
            message=ai_response,
            session_id=session_id or session.title,
            citations=citations,
        )

    async def stream_message(
        self,
        message: str,
        session_id: str | None = None,
        owner_id: str = "anonymous",
        is_admin: bool = False,
    ) -> AsyncIterator[str]:
        session, persisted_id, _, initial_state = await self._prepare_agent_turn(
            message, session_id, owner_id, is_admin
        )

        chunks: list[str] = []
        citations: list[SourceCitation] = []
        seen_urls: set[str] = set()
        final_answer: str | None = None

        try:
            async for event in agent_graph.astream_events(
                initial_state,
                config={"recursion_limit": settings.AGENT_RECURSION_LIMIT},
                version="v2",
            ):
                kind = event.get("event")
                data = event.get("data", {})
                if kind == "on_chat_model_stream":
                    text = _extract_chunk_text(data.get("chunk"))
                    if text:
                        chunks.append(text)
                        yield _format_sse("token", {"text": text})
                elif kind == "on_tool_start":
                    tool_name = str(event.get("name") or "")
                    if tool_name:
                        yield _format_sse("tool_start", {"tool": tool_name})
                elif kind == "on_tool_end":
                    tool_name = str(event.get("name") or "")
                    output = data.get("output")
                    if isinstance(output, ToolMessage):
                        _collect_citations(output.artifact, citations, seen_urls)
                    if tool_name:
                        yield _format_sse("tool_end", {"tool": tool_name})
                elif kind == "on_chain_end" and event.get("name") == "LangGraph":
                    output = data.get("output")
                    if isinstance(output, dict):
                        extracted = _extract_ai_text(output.get("messages", []))
                        if extracted != _FALLBACK_RESPONSE or not chunks:
                            final_answer = extracted
                        if not chunks and extracted:
                            chunks.append(extracted)
                            yield _format_sse("token", {"text": extracted})
        except asyncio.CancelledError:
            if chunks:
                await asyncio.shield(
                    self._repo.add_exchange(persisted_id, message, "".join(chunks))
                )
            raise
        except Exception:
            logger.exception("Streaming agent invocation failed")
            yield _format_sse(
                "error", {"message": "Failed to generate response from AI agent"}
            )
            return

        ai_response = final_answer or "".join(chunks) or _FALLBACK_RESPONSE
        await self._repo.add_exchange(persisted_id, message, ai_response)
        yield _format_sse(
            "done",
            {
                "session_id": session_id or session.title,
                "citations": [c.model_dump() for c in citations],
                "timestamp": datetime.now(UTC).isoformat(),
            },
        )
