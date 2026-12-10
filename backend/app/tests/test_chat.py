from langchain_core.messages import AIMessage, ToolMessage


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
