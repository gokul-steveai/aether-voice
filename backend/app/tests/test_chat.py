from langchain_core.messages import AIMessage, ToolMessage

from app.core.security import create_access_token


def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "X-Request-ID" in response.headers


def test_chat_missing_api_key_returns_graceful_message(client, monkeypatch):
    monkeypatch.setattr("app.agent.graph.settings.GROQ_API_KEY", None)
    response = client.post("/api/chat", json={"message": "Hello"})
    assert response.status_code == 200
    data = response.json()
    assert "GROQ_API_KEY" in data["message"]
    assert data["session_id"]


def test_chat_persists_session_and_lists_sessions(client, monkeypatch):
    monkeypatch.setattr("app.agent.graph.settings.GROQ_API_KEY", None)
    first = client.post(
        "/api/chat",
        json={"message": "First turn", "session_id": "session-persist-1"},
    )
    assert first.status_code == 200
    assert first.json()["session_id"] == "session-persist-1"

    second = client.post(
        "/api/chat",
        json={"message": "Second turn", "session_id": "session-persist-1"},
    )
    assert second.status_code == 200

    sessions_resp = client.get("/api/chat/sessions")
    assert sessions_resp.status_code == 200
    titles = [s["title"] for s in sessions_resp.json()]
    assert "session-persist-1" in titles

    history_resp = client.get("/api/chat/sessions/session-persist-1/messages")
    assert history_resp.status_code == 200
    messages = history_resp.json()
    assert len(messages) == 4
    assert [m["role"] for m in messages] == ["user", "assistant", "user", "assistant"]
    assert messages[0]["content"] == "First turn"
    assert messages[2]["content"] == "Second turn"

    missing_resp = client.get("/api/chat/sessions/does-not-exist/messages")
    assert missing_resp.status_code == 404


def test_chat_returns_url_citations_from_tool_artifacts(client, monkeypatch):
    async def _fake_ainvoke(state, config=None):
        return {
            "messages": [
                *state.messages,
                ToolMessage(
                    content="Source: https://example.com\nURL: https://example.com\nContent: info",
                    tool_call_id="call_1",
                    artifact=[
                        {
                            "source": "https://example.com",
                            "url": "https://example.com",
                            "title": "Example",
                        }
                    ],
                ),
                AIMessage(content="Here is the answer (https://example.com)."),
            ]
        }

    monkeypatch.setattr("app.services.chat_service.agent_graph.ainvoke", _fake_ainvoke)

    resp = client.post("/api/chat", json={"message": "Tell me about example"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["citations"] == [
        {
            "source": "https://example.com",
            "url": "https://example.com",
            "title": "Example",
        }
    ]


def test_session_ownership_isolation(client, admin_headers, monkeypatch) -> None:
    async def _fake_ainvoke(payload, config=None):
        user_text = payload.messages[-1].content
        return {"messages": [AIMessage(content=f"echo:{user_text}")]}

    monkeypatch.setattr("app.services.chat_service.agent_graph.ainvoke", _fake_ainvoke)

    token_a = create_access_token("user-a", "user")
    token_b = create_access_token("user-b", "user")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    r1 = client.post(
        "/api/chat",
        json={"message": "hello from a", "session_id": "shared-name"},
        headers=headers_a,
    )
    assert r1.status_code == 200

    r2 = client.post(
        "/api/chat",
        json={"message": "hello from b", "session_id": "shared-name"},
        headers=headers_b,
    )
    assert r2.status_code == 200

    r3 = client.post(
        "/api/chat",
        json={"message": "secret a", "session_id": "only-a"},
        headers=headers_a,
    )
    assert r3.status_code == 200

    msgs_a = client.get("/api/chat/sessions/shared-name/messages", headers=headers_a)
    assert msgs_a.status_code == 200
    assert [m["content"] for m in msgs_a.json()] == [
        "hello from a",
        "echo:hello from a",
    ]

    msgs_b = client.get("/api/chat/sessions/shared-name/messages", headers=headers_b)
    assert msgs_b.status_code == 200
    assert [m["content"] for m in msgs_b.json()] == [
        "hello from b",
        "echo:hello from b",
    ]

    msgs_only_a_from_b = client.get(
        "/api/chat/sessions/only-a/messages", headers=headers_b
    )
    assert msgs_only_a_from_b.status_code == 404

    sessions_a = client.get("/api/chat/sessions", headers=headers_a)
    assert sessions_a.status_code == 200
    assert {s["title"] for s in sessions_a.json()} == {"shared-name", "only-a"}

    sessions_b = client.get("/api/chat/sessions", headers=headers_b)
    assert sessions_b.status_code == 200
    assert [s["title"] for s in sessions_b.json()] == ["shared-name"]

    sessions_admin = client.get("/api/chat/sessions", headers=admin_headers)
    assert sessions_admin.status_code == 200
    shared_sessions_for_admin = [
        s for s in sessions_admin.json() if s["title"] == "shared-name"
    ]
    assert len(shared_sessions_for_admin) == 2


def test_history_trimmed_by_char_budget() -> None:
    from types import SimpleNamespace

    from app.services.chat_service import _to_langchain_messages

    rows = [
        SimpleNamespace(role="user", content="a" * 80),
        SimpleNamespace(role="assistant", content="b" * 80),
        SimpleNamespace(role="user", content="latest-question"),
    ]
    msgs = _to_langchain_messages(rows, max_chars=100)
    assert [m.content for m in msgs] == ["b" * 80, "latest-question"]


def test_chat_stream_emits_tokens_tool_events_and_citations(
    client, monkeypatch
) -> None:
    async def _fake_astream_events(payload, config=None, version="v2"):
        yield {"event": "on_tool_start", "name": "rag_search_tool", "data": {}}
        yield {
            "event": "on_tool_end",
            "name": "rag_search_tool",
            "data": {
                "output": ToolMessage(
                    content="doc",
                    tool_call_id="c1",
                    artifact=[
                        {
                            "source": "https://example.com/guide",
                            "url": "https://example.com/guide",
                            "title": "Guide",
                        }
                    ],
                )
            },
        }
        yield {
            "event": "on_chat_model_stream",
            "name": "ChatOpenAI",
            "data": {"chunk": AIMessage(content="Hello ")},
        }
        yield {
            "event": "on_chat_model_stream",
            "name": "ChatOpenAI",
            "data": {"chunk": AIMessage(content="world")},
        }

    monkeypatch.setattr(
        "app.services.chat_service.agent_graph.astream_events",
        _fake_astream_events,
    )

    resp = client.post(
        "/api/chat/stream",
        json={"message": "hi", "session_id": "stream-test"},
    )
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/event-stream")
    body = resp.text
    assert "event: tool_start" in body
    assert '"tool": "rag_search_tool"' in body
    assert "event: token" in body
    assert '"text": "Hello "' in body
    assert "event: done" in body
    assert '"https://example.com/guide"' in body

    history = client.get("/api/chat/sessions/stream-test/messages")
    assert history.status_code == 200
    assert [m["content"] for m in history.json()] == ["hi", "Hello world"]


def test_rename_and_delete_session_ownership(client, monkeypatch) -> None:
    async def _fake_ainvoke(payload, config=None):
        return {"messages": [AIMessage(content="ok")]}

    monkeypatch.setattr("app.services.chat_service.agent_graph.ainvoke", _fake_ainvoke)

    token_a = create_access_token("owner-a", "user")
    token_b = create_access_token("owner-b", "user")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    r = client.post(
        "/api/chat",
        json={"message": "hello", "session_id": "to-rename"},
        headers=headers_a,
    )
    assert r.status_code == 200

    # Unauthenticated callers cannot rename or delete anonymous sessions
    assert (
        client.patch(
            "/api/chat/sessions/to-rename",
            json={"title": "anon-hijack"},
        ).status_code
        == 401
    )
    assert client.delete("/api/chat/sessions/to-rename").status_code == 401

    # User B cannot rename or delete User A's session
    assert (
        client.patch(
            "/api/chat/sessions/to-rename",
            json={"title": "hijacked"},
            headers=headers_b,
        ).status_code
        == 404
    )
    assert (
        client.delete("/api/chat/sessions/to-rename", headers=headers_b).status_code
        == 404
    )

    # Blank/whitespace title is rejected with 422
    blank_resp = client.patch(
        "/api/chat/sessions/to-rename",
        json={"title": "   "},
        headers=headers_a,
    )
    assert blank_resp.status_code == 422

    # User A can rename and then delete their session
    renamed = client.patch(
        "/api/chat/sessions/to-rename",
        json={"title": "renamed-session"},
        headers=headers_a,
    )
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "renamed-session"

    deleted = client.delete("/api/chat/sessions/renamed-session", headers=headers_a)
    assert deleted.status_code == 204
    assert (
        client.get(
            "/api/chat/sessions/renamed-session/messages", headers=headers_a
        ).status_code
        == 404
    )


def test_health_probes_and_request_id_sanitization(client) -> None:
    live = client.get("/health/live", headers={"X-Request-ID": "bad\nheader"})
    assert live.status_code == 200
    assert live.json()["status"] == "ok"
    assert "\n" not in live.headers["X-Request-ID"]

    trailing = client.get("/health/live", headers={"X-Request-ID": "req-123\n"})
    assert trailing.status_code == 200
    assert trailing.headers["X-Request-ID"] != "req-123\n"
    assert "\n" not in trailing.headers["X-Request-ID"]

    ready = client.get("/health/ready", headers={"X-Request-ID": "req-123"})
    assert ready.status_code == 200
    assert ready.json()["status"] == "ok"
    assert ready.headers["X-Request-ID"] == "req-123"
