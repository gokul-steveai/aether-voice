import asyncio
from pathlib import Path
from typing import Protocol

import chromadb
from fastapi import UploadFile
from langchain_chroma import Chroma
from langchain_core.documents import Document as LangChainDocument
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.core.config import settings
from app.core.exceptions import ValidationAppError
from app.schemas.rag import RAGDocumentInfo, RAGResult, UploadResponse
from app.services.document_parser import DocumentParser
from app.services.storage import save_upload_file
from app.services.url_loader import fetch_url_document


class RAGServiceProtocol(Protocol):
    async def ingest_file(self, file_path: str) -> int: ...
    async def ingest_url(self, url: str) -> int: ...
    async def similarity_search(
        self, query: str, k: int = 4
    ) -> list[LangChainDocument]: ...
    async def list_documents(self) -> list[RAGDocumentInfo]: ...
    async def delete_document(self, source: str) -> int: ...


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
            collection_metadata={"hnsw:space": "cosine"},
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

    def _similarity_search_sync(self, query: str, k: int) -> list[LangChainDocument]:
        scored = self.vector_store.similarity_search_with_score(query, k=k)
        min_score = settings.RAG_MIN_RELEVANCE_SCORE
        if min_score <= 0:
            return [doc for doc, _ in scored]
        return [
            doc
            for doc, distance in scored
            if (1.0 - float(distance) / 2.0) >= min_score
        ]

    async def similarity_search(
        self, query: str, k: int = 4
    ) -> list[LangChainDocument]:
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, self._similarity_search_sync, query, k)

    def _list_documents_sync(self) -> list[RAGDocumentInfo]:
        raw = self.vector_store.get(include=["metadatas"])
        metadatas = raw.get("metadatas") or []
        grouped: dict[str, RAGDocumentInfo] = {}
        for meta in metadatas:
            if not isinstance(meta, dict):
                continue
            source = str(meta.get("source") or "Unknown")
            entry = grouped.get(source)
            if entry is None:
                grouped[source] = RAGDocumentInfo(
                    source=source,
                    file_type=str(meta["file_type"]) if meta.get("file_type") else None,
                    url=str(meta["url"]) if meta.get("url") else None,
                    chunks=1,
                )
            else:
                entry.chunks += 1
        return list(grouped.values())

    async def list_documents(self) -> list[RAGDocumentInfo]:
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, self._list_documents_sync)

    def _delete_document_sync(self, source: str) -> int:
        raw = self.vector_store.get(where={"source": source}, include=[])
        ids = raw.get("ids") or []
        if not ids:
            return 0
        self.vector_store.delete(ids=ids)
        return len(ids)

    async def delete_document(self, source: str) -> int:
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, self._delete_document_sync, source)


async def ingest_uploaded_file(
    file: UploadFile, rag: RAGServiceProtocol
) -> UploadResponse:
    safe_filename, file_path = await save_upload_file(file)
    try:
        num_chunks = await rag.ingest_file(str(file_path))
        return UploadResponse(
            filename=safe_filename, status="indexed", chunks=num_chunks
        )
    except ValueError as err:
        file_path.unlink(missing_ok=True)
        raise ValidationAppError(str(err)) from err
    except Exception:
        file_path.unlink(missing_ok=True)
        raise


async def search_knowledge_base(
    query: str, k: int, rag: RAGServiceProtocol
) -> list[RAGResult]:
    try:
        results = await rag.similarity_search(query, k)
    except ValueError as err:
        raise ValidationAppError(str(err)) from err
    return [
        RAGResult(content=doc.page_content, metadata=doc.metadata) for doc in results
    ]
