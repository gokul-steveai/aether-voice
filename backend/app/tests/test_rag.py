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
