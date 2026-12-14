import os
import shutil
import sys
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from langchain_core.documents import Document as LangChainDocument

backend_path = Path(__file__).parent.parent.parent / "backend"
sys.path.insert(0, str(backend_path))

TEST_TMP_DIR = tempfile.mkdtemp(prefix="voice_agent_tests_")
os.environ["UPLOAD_DIR"] = str(Path(TEST_TMP_DIR) / "uploads")
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{Path(TEST_TMP_DIR) / 'test.db'}"
os.environ["CHROMA_PERSIST_DIR"] = str(Path(TEST_TMP_DIR) / "chroma")

from app.core.dependencies import get_rag_service
from app.core.rate_limit import chat_rate_limiter
from app.core.security import create_access_token
from app.main import app
from app.schemas.rag import RAGDocumentInfo


class FakeRAGService:
    def __init__(self) -> None:
        self.docs: list[LangChainDocument] = []

    async def ingest_file(self, file_path: str) -> int:
        content = Path(file_path).read_text(encoding="utf-8")
        if not content.strip():
            return 0
        self.docs.append(
            LangChainDocument(
                page_content=content,
                metadata={"source": Path(file_path).name, "file_type": "txt"},
            )
        )
        return 1

    async def ingest_url(self, url: str) -> int:
        self.docs.append(
            LangChainDocument(
                page_content=f"Fetched content from {url}",
                metadata={
                    "source": url,
                    "url": url,
                    "title": "Example Page",
                    "file_type": "url",
                },
            )
        )
        return 1

    async def similarity_search(
        self, query: str, k: int = 4
    ) -> list[LangChainDocument]:
        matches = [d for d in self.docs if query.lower() in d.page_content.lower()]
        return (matches or self.docs)[:k]

    async def list_documents(self) -> list[RAGDocumentInfo]:
        grouped: dict[str, RAGDocumentInfo] = {}
        for d in self.docs:
            src = str(d.metadata.get("source") or "Unknown")
            if src not in grouped:
                grouped[src] = RAGDocumentInfo(
                    source=src,
                    file_type=str(d.metadata.get("file_type"))
                    if d.metadata.get("file_type")
                    else None,
                    url=str(d.metadata.get("url")) if d.metadata.get("url") else None,
                    chunks=1,
                )
            else:
                grouped[src].chunks += 1
        return list(grouped.values())

    async def delete_document(self, source: str) -> int:
        before = len(self.docs)
        self.docs = [d for d in self.docs if d.metadata.get("source") != source]
        return before - len(self.docs)


@pytest.fixture(scope="session", autouse=True)
def cleanup_test_dir():
    yield
    shutil.rmtree(TEST_TMP_DIR, ignore_errors=True)


@pytest.fixture
def fake_rag() -> FakeRAGService:
    return FakeRAGService()


@pytest.fixture
def client(fake_rag: FakeRAGService):
    chat_rate_limiter.reset()
    app.dependency_overrides[get_rag_service] = lambda: fake_rag
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    chat_rate_limiter.reset()


@pytest.fixture
def admin_headers() -> dict[str, str]:
    token = create_access_token(sub="admin", role="admin")
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def guest_headers() -> dict[str, str]:
    token = create_access_token(
        sub="widget_guest", role="guest", scope="https://site.test"
    )
    return {"Authorization": f"Bearer {token}"}
