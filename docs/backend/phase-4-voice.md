# Phase 4: Voice Pipeline (STT, TTS & Real-Time WebSocket)

## Objective
Implement local Speech-to-Text and Text-to-Speech services and a real-time WebSocket endpoint for bidirectional voice conversation.

---

## Technical Stack
- **STT:** `faster-whisper` (CTranslate2-optimized Whisper) - local, free, supports GPU/CPU
- **TTS:** `Kokoro` (82M param, Apache 2.0) or `Piper` (local, fast) - free, high-quality
- **Real-Time Communication:** FastAPI WebSockets (`/api/ws/voice`)
- **Audio Format:** 16kHz mono PCM (STT), 24kHz mono PCM/Opus (TTS)

---

## Detailed Step-by-Step Implementation Plan

### 1. STT Service (`backend/app/services/stt_service.py`)
- Load `faster-whisper` model (`base` or `small`) on startup.
- Implement `transcribe(audio_bytes: bytes, language: str = "en") -> str`:
  - Convert incoming WebM/Opus to 16kHz PCM WAV using `ffmpeg-python` or `pydub`.
  - Run `model.transcribe()` with `beam_size=5`.
  - Return transcript text.

### 2. TTS Service (`backend/app/services/tts_service.py`)
- Initialize `Kokoro` (via `kokoro-onnx`) or `Piper` (via `piper-tts` or subprocess).
- Implement `synthesize(text: str) -> bytes`:
  - Generate audio array (float32) at 24kHz.
  - Convert to WAV/MP3 bytes for streaming.

### 3. Speech Endpoints (`backend/app/routers/speech.py`)
- `POST /api/stt`: Accept `multipart/form-data` with audio file, return transcript JSON.
- `POST /api/tts`: Accept JSON `{ text: string, voice?: string }`, stream audio response (`audio/wav`).

### 4. WebSocket Voice Endpoint (`backend/app/routers/websocket.py`)
- Endpoint: `ws://localhost:8000/api/ws/voice`
- **Protocol (Client → Server):**
  - `{"type": "audio_chunk", "data": base64_audio}`
  - `{"type": "text_message", "content": "..."}`
  - `{"type": "end_stream"}`
- **Protocol (Server → Client):**
  - `{"type": "transcript", "text": "..."}`
  - `{"type": "response_chunk", "text": "..."}`
  - `{"type": "audio_chunk", "data": base64_audio}`
  - `{"type": "status", "state": "listening|thinking|speaking"}`
- **Flow:**
  1. Buffer incoming audio chunks, send to STT when silence detected or `end_stream`.
  2. Run agent graph with transcript as user input.
  3. Stream LLM tokens as `response_chunk` and synthesize TTS audio chunks.

---

## Verification & Testing
- Test STT endpoint with sample WAV file.
- Test TTS endpoint returns valid audio.
- Open WebSocket in browser JS console and verify round-trip voice conversation.
