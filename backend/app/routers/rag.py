from fastapi import APIRouter, Depends, Query, UploadFile

from app.core.dependencies import get_rag_service
from app.core.security import require_role
from app.schemas.rag import (
    RAGDeleteResponse,
    RAGDocumentInfo,
    RAGResult,
    UploadResponse,
    URLIngestRequest,
)
from app.services.rag_service import (
    RAGServiceProtocol,
    ingest_uploaded_file,
    search_knowledge_base,
)

router = APIRouter(
    prefix="/api/rag",
    tags=["RAG"],
    dependencies=[Depends(require_role("admin"))],
)


@router.post("/upload", response_model=UploadResponse)
async def upload_document(
    file: UploadFile,
    rag: RAGServiceProtocol = Depends(get_rag_service),
) -> UploadResponse:
    return await ingest_uploaded_file(file, rag)


@router.post("/ingest-url", response_model=UploadResponse)
async def ingest_url(
    request: URLIngestRequest,
    rag: RAGServiceProtocol = Depends(get_rag_service),
) -> UploadResponse:
    url_str = str(request.url)
    num_chunks = await rag.ingest_url(url_str)
    return UploadResponse(filename=url_str, status="indexed", chunks=num_chunks)


@router.get("/search", response_model=list[RAGResult])
async def search_documents(
    query: str = Query(min_length=1),
    k: int = Query(default=4, ge=1, le=20),
    rag: RAGServiceProtocol = Depends(get_rag_service),
) -> list[RAGResult]:
    return await search_knowledge_base(query, k, rag)


@router.get("/documents", response_model=list[RAGDocumentInfo])
async def list_documents(
    rag: RAGServiceProtocol = Depends(get_rag_service),
) -> list[RAGDocumentInfo]:
    return await rag.list_documents()


@router.delete("/documents", response_model=RAGDeleteResponse)
async def delete_document(
    source: str = Query(min_length=1),
    rag: RAGServiceProtocol = Depends(get_rag_service),
) -> RAGDeleteResponse:
    deleted = await rag.delete_document(source)
    return RAGDeleteResponse(source=source, deleted_chunks=deleted)
