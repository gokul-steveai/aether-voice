from fastapi import APIRouter, Depends, Query, UploadFile

from app.core.exceptions import ValidationAppError
from app.core.security import require_role
from app.schemas.rag import RAGResult, UploadResponse, URLIngestRequest
from app.services.rag_service import RAGServiceProtocol, get_rag_service
from app.services.storage import save_upload_file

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
    safe_filename, file_path = await save_upload_file(file)
    try:
        num_chunks = await rag.ingest_file(str(file_path))
        return UploadResponse(filename=safe_filename, status="indexed", chunks=num_chunks)
    except ValueError as e:
        file_path.unlink(missing_ok=True)
        raise ValidationAppError(str(e)) from e
    except Exception:
        file_path.unlink(missing_ok=True)
        raise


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
    try:
        results = await rag.similarity_search(query, k)
    except ValueError as e:
        raise ValidationAppError(str(e)) from e
    return [RAGResult(content=doc.page_content, metadata=doc.metadata) for doc in results]
