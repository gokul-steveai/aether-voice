import io


def test_rag_upload_and_search(client, admin_headers):
    content = b"FastAPI and LangGraph power this voice agent."
    files = {"file": ("notes.txt", io.BytesIO(content), "text/plain")}

    upload_resp = client.post("/api/rag/upload", files=files, headers=admin_headers)
    assert upload_resp.status_code == 200
    upload_data = upload_resp.json()
    assert upload_data["status"] == "indexed"
    assert upload_data["chunks"] == 1

    search_resp = client.get(
        "/api/rag/search?query=LangGraph&k=2", headers=admin_headers
    )
    assert search_resp.status_code == 200
    results = search_resp.json()
    assert len(results) == 1
    assert "LangGraph" in results[0]["content"]


def test_rag_upload_rejects_invalid_extension(client, admin_headers):
    files = {"file": ("bad.xyz", io.BytesIO(b"data"), "application/octet-stream")}
    response = client.post("/api/rag/upload", files=files, headers=admin_headers)
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_rag_upload_sanitizes_filename(client, admin_headers):
    files = {"file": ("../../../etc/passwd.txt", io.BytesIO(b"safe"), "text/plain")}
    response = client.post("/api/rag/upload", files=files, headers=admin_headers)
    assert response.status_code == 200
    filename = response.json()["filename"]
    assert "../" not in filename
    assert "etc" not in filename


def test_rag_ingest_url_and_search(client, admin_headers):
    resp = client.post(
        "/api/rag/ingest-url",
        json={"url": "https://example.com/docs"},
        headers=admin_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["filename"] == "https://example.com/docs"
    assert data["status"] == "indexed"
    assert data["chunks"] == 1

    search_resp = client.get(
        "/api/rag/search?query=example.com&k=2", headers=admin_headers
    )
    assert search_resp.status_code == 200
    results = search_resp.json()
    assert len(results) == 1
    assert results[0]["metadata"]["url"] == "https://example.com/docs"

    docs_resp = client.get("/api/rag/documents", headers=admin_headers)
    assert docs_resp.status_code == 200
    assert len(docs_resp.json()) == 1
    assert docs_resp.json()[0]["source"] == "https://example.com/docs"

    del_resp = client.delete(
        "/api/rag/documents?source=https://example.com/docs", headers=admin_headers
    )
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted_chunks"] == 1
    assert client.get("/api/rag/documents", headers=admin_headers).json() == []


def test_rag_upload_rejects_oversized_file(client, admin_headers):
    oversized = b"a" * (10 * 1024 * 1024 + 1)
    files = {"file": ("big.txt", io.BytesIO(oversized), "text/plain")}
    response = client.post("/api/rag/upload", files=files, headers=admin_headers)
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_chroma_rag_filters_low_relevance_results(monkeypatch) -> None:
    from langchain_core.documents import Document

    from app.core.config import settings
    from app.services.rag_service import ChromaRAGService

    monkeypatch.setattr(settings, "RAG_MIN_RELEVANCE_SCORE", 0.25)

    class _StubVectorStore:
        def similarity_search_with_score(self, query: str, k: int = 4):
            return [
                (Document(page_content="close match"), 0.4),  # score 0.80
                (Document(page_content="gibberish match"), 1.8),  # score 0.10
            ]

    svc = ChromaRAGService.__new__(ChromaRAGService)
    monkeypatch.setattr(svc, "vector_store", _StubVectorStore(), raising=False)
    results = svc._similarity_search_sync("query", k=4)
    assert [doc.page_content for doc in results] == ["close match"]
