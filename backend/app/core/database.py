from collections.abc import AsyncGenerator
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlmodel import SQLModel

from app.core.config import settings

if (
    settings.DATABASE_URL.startswith("sqlite+aiosqlite:///")
    and ":memory:" not in settings.DATABASE_URL
):
    db_path = settings.DATABASE_URL.removeprefix("sqlite+aiosqlite:///")
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)

engine = create_async_engine(settings.DATABASE_URL, echo=settings.SQLALCHEMY_ECHO)
async_session_maker = async_sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)


async def init_db() -> None:
    import app.models.chat  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
        if settings.DATABASE_URL.startswith("sqlite"):
            cols_result = await conn.execute(text("PRAGMA table_info(chatsession)"))
            col_names = {row[1] for row in cols_result.fetchall()}
            if "owner_id" not in col_names:
                await conn.execute(
                    text(
                        "ALTER TABLE chatsession "
                        "ADD COLUMN owner_id TEXT NOT NULL DEFAULT 'anonymous'"
                    )
                )


async def get_session() -> AsyncGenerator[AsyncSession]:
    async with async_session_maker() as session:
        yield session
