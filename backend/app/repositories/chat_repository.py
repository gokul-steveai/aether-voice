from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import col, select

from app.core.exceptions import ValidationAppError
from app.models.chat import ChatMessage, ChatSession


class ChatRepository:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_or_create_session(
        self,
        raw_session_id: str | None,
        owner_id: str = "anonymous",
        is_admin: bool = False,
    ) -> ChatSession:
        if raw_session_id and raw_session_id.isdigit():
            existing = await self._db.get(ChatSession, int(raw_session_id))
            if existing is not None and (is_admin or existing.owner_id == owner_id):
                return existing

        title = raw_session_id or "default"
        stmt = select(ChatSession).where(ChatSession.title == title)
        if not is_admin:
            stmt = stmt.where(ChatSession.owner_id == owner_id)
        result = await self._db.execute(stmt)
        existing = result.scalar_one_or_none()
        if existing is not None:
            return existing

        session = ChatSession(title=title, owner_id=owner_id)
        self._db.add(session)
        await self._db.commit()
        await self._db.refresh(session)
        return session

    async def list_sessions(
        self, owner_id: str | None = None, limit: int = 50
    ) -> list[ChatSession]:
        stmt = select(ChatSession).order_by(col(ChatSession.id).desc()).limit(limit)
        if owner_id is not None:
            stmt = stmt.where(ChatSession.owner_id == owner_id)
        result = await self._db.execute(stmt)
        return list(result.scalars().all())

    async def get_session_by_identifier(
        self, raw_session_id: str, owner_id: str | None = None
    ) -> ChatSession | None:
        if raw_session_id.isdigit():
            existing = await self._db.get(ChatSession, int(raw_session_id))
            if existing is not None and (
                owner_id is None or existing.owner_id == owner_id
            ):
                return existing
        stmt = select(ChatSession).where(ChatSession.title == raw_session_id)
        if owner_id is not None:
            stmt = stmt.where(ChatSession.owner_id == owner_id)
        result = await self._db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_recent_messages(
        self, session_id: int, limit: int = 20
    ) -> list[ChatMessage]:
        stmt = (
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(col(ChatMessage.id).desc())
            .limit(limit)
        )
        result = await self._db.execute(stmt)
        return list(reversed(result.scalars().all()))

    async def add_exchange(
        self, session_id: int, user_content: str, assistant_content: str
    ) -> None:
        self._db.add(
            ChatMessage(session_id=session_id, role="user", content=user_content)
        )
        self._db.add(
            ChatMessage(
                session_id=session_id, role="assistant", content=assistant_content
            )
        )
        await self._db.commit()

    async def rename_session(self, session: ChatSession, title: str) -> ChatSession:
        cleaned = title.strip()
        stmt = select(ChatSession).where(
            ChatSession.owner_id == session.owner_id,
            ChatSession.title == cleaned,
            col(ChatSession.id) != session.id,
        )
        duplicate = (await self._db.execute(stmt)).scalar_one_or_none()
        if duplicate is not None:
            raise ValidationAppError(f"Session title '{cleaned}' already exists")
        session.title = cleaned
        self._db.add(session)
        await self._db.commit()
        await self._db.refresh(session)
        return session

    async def delete_session(self, session: ChatSession) -> None:
        if session.id is not None:
            await self._db.execute(
                delete(ChatMessage).where(col(ChatMessage.session_id) == session.id)
            )
        await self._db.delete(session)
        await self._db.commit()
