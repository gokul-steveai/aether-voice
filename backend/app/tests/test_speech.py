import io

import pytest

from app.core.dependencies import get_stt_service
from app.main import app
from app.services.stt_service import convert_to_wav
from app.services.tts_service import generate_fallback_audio


class _StubSTTService:
    async def transcribe(self, audio_bytes: bytes, language: str | None = None) -> str:
        return "transcribed text"


def test_convert_to_wav_decodes_multi_frame_audio():
    wav_in = generate_fallback_audio("hello world from test", speed=1.0)
    wav_out = convert_to_wav(wav_in)
    assert wav_out.startswith(b"RIFF")
    assert len(wav_out) > 1000


def test_convert_to_wav_rejects_empty_and_garbage():
    with pytest.raises(ValueError, match="empty"):
        convert_to_wav(b"")

    with pytest.raises(ValueError, match="decode"):
        convert_to_wav(b"not-valid-audio-bytes")


def test_tts_endpoint_returns_wav(client):
    resp = client.post("/api/tts", json={"text": "Hello voice agent", "speed": 1.0})
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("audio/wav")
    assert resp.content.startswith(b"RIFF")


def test_stt_endpoint_valid_and_empty(client):
    app.dependency_overrides[get_stt_service] = lambda: _StubSTTService()
    files = {"file": ("clip.wav", io.BytesIO(b"RIFF....WAVE"), "audio/wav")}
    resp = client.post("/api/stt", files=files)
    assert resp.status_code == 200
    assert resp.json() == {"transcript": "transcribed text", "language": "en"}

    empty_files = {"file": ("empty.wav", io.BytesIO(b""), "audio/wav")}
    empty_resp = client.post("/api/stt", files=empty_files)
    assert empty_resp.status_code == 400


def test_voice_websocket_text_roundtrip(client, monkeypatch):
    monkeypatch.setattr("app.agent.graph.settings.GROQ_API_KEY", None)
    with client.websocket_connect("/api/ws/voice") as ws:
        ws.send_json({"type": "text_message", "content": "Hello via voice"})
        events = [ws.receive_json() for _ in range(5)]

        assert events[0] == {"type": "status", "state": "thinking"}
        assert events[1]["type"] == "response_chunk"
        assert "GROQ_API_KEY" in events[1]["text"]
        assert events[2] == {"type": "status", "state": "speaking"}
        assert events[3]["type"] == "audio_chunk"
        assert len(events[3]["data"]) > 0
        assert events[4] == {"type": "status", "state": "idle"}


def test_voice_websocket_rejects_disallowed_origin_and_bad_token(client):
    from starlette.websockets import WebSocketDisconnect

    with (
        pytest.raises(WebSocketDisconnect),
        client.websocket_connect(
            "/api/ws/voice", headers={"origin": "https://evil.example.com"}
        ),
    ):
        pass

    with (
        pytest.raises(WebSocketDisconnect),
        client.websocket_connect("/api/ws/voice?token=bad.jwt.token"),
    ):
        pass
