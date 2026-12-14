import logging
from typing import Any

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, ToolMessage

from app.agent.graph import agent_graph
from app.agent.state import AgentState
from app.core.config import settings
from app.core.exceptions import UpstreamServiceAppError
from app.repositories.chat_repository import ChatRepository
from app.schemas.chat import ChatResponse, SourceCitation

logger = logging.getLogger(__name__)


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
    return "I'm sorry, I couldn't generate a response."


def _extract_url_citations(messages: list[BaseMessage]) -> list[SourceCitation]:
    citations: list[SourceCitation] = []
    seen_urls: set[str] = set()

    for msg in messages:
        if not isinstance(msg, ToolMessage) or not isinstance(msg.artifact, list):
            continue
        for item in msg.artifact:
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
    return citations


class ChatService:
    def __init__(self, repo: ChatRepository) -> None:
        self._repo = repo

    async def send_message(
        self,
        message: str,
        session_id: str | None = None,
        owner_id: str = "anonymous",
        is_admin: bool = False,
    ) -> ChatResponse:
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
        await self._repo.add_exchange(session.id, message, ai_response)

        return ChatResponse(
            message=ai_response,
            session_id=session_id or session.title,
            citations=citations,
        )
