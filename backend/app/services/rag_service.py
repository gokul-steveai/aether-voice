import asyncio
from pathlib import Path
from typing import Protocol

import chromadb
from langchain_chroma import Chroma
from langchain_core.documents import Document as LangChainDocument
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.core.config import settings
from app.services.document_parser import DocumentParser
from app.services.url_loader import fetch_url_document


class RAGServiceProtocol(Protocol):
    async def ingest_file(self, file_path: str) -> int: ...
    async def ingest_url(self, url: str) -> int: ...
    async def similarity_search(
        self, query: str, k: int = 4
    ) -> list[LangChainDocument]: ...


_rag_service: "ChromaRAGService | None" = None


class ChromaRAGService:
    def __init__(self) -> None:
        persist_dir = Path(settings.CHROMA_PERSIST_DIR)
        persist_dir.mkdir(parents=True, exist_ok=True)

        self.embeddings = HuggingFaceEmbeddings(model_name=settings.EMBEDDING_MODEL)
        self.chroma_client = chromadb.PersistentClient(path=str(persist_dir))
        self.vector_store = Chroma(
            client=self.chroma_client,
            embedding_function=self.embeddings,
            collection_name="documents",
        )
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=settings.CHUNK_SIZE, chunk_overlap=settings.CHUNK_OVERLAP
        )
        self.parser = DocumentParser()

    async def _index_documents(self, documents: list[LangChainDocument]) -> int:
        if not documents:
            return 0
        loop = asyncio.get_running_loop()
        chunks = await loop.run_in_executor(
            None, self.text_splitter.split_documents, documents
        )
        if not chunks:
            return 0
        await loop.run_in_executor(None, self.vector_store.add_documents, chunks)
        return len(chunks)

    async def ingest_file(self, file_path: str) -> int:
        loop = asyncio.get_running_loop()
        parsed_docs = await loop.run_in_executor(
            None, self.parser.parse_file, file_path
        )
        documents = [
            LangChainDocument(
                page_content=doc["page_content"], metadata=doc["metadata"]
            )
            for doc in parsed_docs
        ]
        return await self._index_documents(documents)

    async def ingest_url(self, url: str) -> int:
        doc = await fetch_url_document(url)
        if not doc["page_content"].strip():
            return 0
        lc_doc = LangChainDocument(
            page_content=doc["page_content"], metadata=doc["metadata"]
        )
        return await self._index_documents([lc_doc])

    async def similarity_search(
        self, query: str, k: int = 4
    ) -> list[LangChainDocument]:
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(
            None, self.vector_store.similarity_search, query, k
        )


def get_rag_service() -> RAGServiceProtocol:
    global _rag_service
    if _rag_service is None:
        _rag_service = ChromaRAGService()
    return _rag_service
