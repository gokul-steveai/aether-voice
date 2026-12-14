from typing import Any

from pydantic import AnyHttpUrl, BaseModel, Field


class URLIngestRequest(BaseModel):
    url: AnyHttpUrl


class RAGRequest(BaseModel):
    query: str = Field(min_length=1)
    k: int = Field(default=4, ge=1, le=20)


class RAGResult(BaseModel):
    content: str
    metadata: dict[str, Any]


class RAGResponse(BaseModel):
    query: str
    results: list[RAGResult]
    total_results: int


class UploadResponse(BaseModel):
    filename: str
    status: str
    chunks: int


class RAGDocumentInfo(BaseModel):
    source: str
    file_type: str | None = None
    url: str | None = None
    chunks: int


class RAGDeleteResponse(BaseModel):
    source: str
    deleted_chunks: int
