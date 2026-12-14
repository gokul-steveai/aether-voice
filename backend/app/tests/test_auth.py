import io

from app.core.config import settings
from app.core.security import create_access_token


def test_admin_login_success_and_me(client):
    resp = client.post(
        "/api/auth/login",
        json={"username": settings.ADMIN_USERNAME, "password": settings.ADMIN_PASSWORD},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["role"] == "admin"
    token = data["access_token"]

    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["role"] == "admin"


def test_admin_login_rejects_invalid_credentials(client):
    resp = client.post(
        "/api/auth/login",
        json={"username": settings.ADMIN_USERNAME, "password": "wrong-password"},
    )
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "UNAUTHORIZED"


def test_widget_token_and_origin_enforcement(client, monkeypatch):
    bad_key = client.post("/api/auth/widget-token", json={"site_key": "invalid"})
    assert bad_key.status_code == 403

    monkeypatch.setattr(settings, "WIDGET_ALLOWED_ORIGINS", "https://allowed.com")
    bad_origin = client.post(
        "/api/auth/widget-token",
        json={"site_key": settings.WIDGET_SITE_KEY},
        headers={"Origin": "https://evil.com"},
    )
    assert bad_origin.status_code == 403

    good_origin = client.post(
        "/api/auth/widget-token",
        json={"site_key": settings.WIDGET_SITE_KEY},
        headers={"Origin": "https://allowed.com"},
    )
    assert good_origin.status_code == 200
    assert good_origin.json()["role"] == "guest"


def test_rag_endpoints_require_authentication(client):
    files = {"file": ("notes.txt", io.BytesIO(b"hi"), "text/plain")}
    assert client.post("/api/rag/upload", files=files).status_code == 401
    assert (
        client.post(
            "/api/rag/ingest-url", json={"url": "https://example.com"}
        ).status_code
        == 401
    )
    assert client.get("/api/rag/search?query=test").status_code == 401


def test_rag_endpoints_deny_guest_and_user_roles(client, guest_headers):
    files = {"file": ("notes.txt", io.BytesIO(b"hi"), "text/plain")}
    upload_resp = client.post("/api/rag/upload", files=files, headers=guest_headers)
    assert upload_resp.status_code == 403
    assert upload_resp.json()["error"]["code"] == "FORBIDDEN"

    url_resp = client.post(
        "/api/rag/ingest-url",
        json={"url": "https://example.com"},
        headers=guest_headers,
    )
    assert url_resp.status_code == 403

    search_resp = client.get("/api/rag/search?query=test", headers=guest_headers)
    assert search_resp.status_code == 403

    user_token = create_access_token(sub="user1", role="user")
    user_resp = client.post(
        "/api/rag/ingest-url",
        json={"url": "https://example.com"},
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert user_resp.status_code == 403


def test_guest_can_chat_with_valid_token(client, guest_headers, monkeypatch):
    monkeypatch.setattr("app.agent.graph.settings.GROQ_API_KEY", None)
    resp = client.post("/api/chat", json={"message": "Hello"}, headers=guest_headers)
    assert resp.status_code == 200


def test_tampered_token_is_rejected(client):
    resp = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid.token.signature"},
    )
    assert resp.status_code == 401
