# Phase 1: Backend Core, Database & FastAPI Setup

## Objective
Establish the robust Python FastAPI backend foundation, configuration management, database persistence for sessions and chat history, and core API routers.

---

## Technical Stack
- **Framework:** FastAPI (Python 3.11+)
- **ASGI Server:** Uvicorn
- **Database:** SQLite / PostgreSQL with SQLAlchemy & SQLModel / Alembic for migrations
- **Environment Management:** `python-dotenv`, `pydantic-settings`
- **Logging & Observability:** Python standard `logging` with structured JSON format

---

## Detailed Step-by-Step Implementation Plan

### 1. Project Directory Structure
```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI app instance, CORS, startup/shutdown events
│   ├── config.py            # Pydantic Settings configuration from .env
│   ├── database.py          # SQLAlchemy engine, session maker, base model
│   ├── models/              # DB models (User, Session, Message, Document)
│   │   ├── __init__.py
│   │   └── chat.py
│   ├── schemas/             # Pydantic request/response validation schemas
│   │   ├── __init__.py
│   │   └── chat.py
│   ├── routers/             # API route handlers
│   │   ├── __init__.py
│   │   ├── chat.py          # Text chat & history endpoints
│   │   ├── rag.py           # Document upload & vector store management
│   │   ├── speech.py        # STT and TTS endpoints
│   │   └── websocket.py     # Real-time voice WebSocket endpoint
│   └── services/            # Business logic & integrations
│       ├── __init__.py
│       ├── llm.py           # Groq/Gemini LLM client wrapper
│       ├── rag_service.py   # Embedding & vector DB wrapper
│       ├── stt_service.py   # Faster-Whisper wrapper
│       └── tts_service.py   # Kokoro/Piper TTS wrapper
├── tests/                   # Pytest test suite
│   ├── __init__.py
│   └── test_main.py
├── pyproject.toml
└── .env.example
```

### 2. Configuration & Dependencies (`pyproject.toml` via `uv`)
Manage dependencies with `uv`:
```bash
uv add fastapi "uvicorn[standard]" pydantic pydantic-settings sqlmodel aiosqlite python-multipart httpx
uv add --dev pytest pytest-asyncio ruff mypy
```

Core dependencies:
```toml
dependencies = [
    "fastapi>=0.115.0",
    "uvicorn[standard]>=0.30.0",
    "pydantic>=2.8.0",
    "pydantic-settings>=2.3.0",
    "sqlmodel>=0.0.22",
    "aiosqlite>=0.20.0",
    "python-multipart>=0.0.9",
    "httpx>=0.27.0",
]
```

### 3. Database Schema (`app/models/chat.py`)
- **`ChatSession`**: `id` (UUID/String), `title` (String), `created_at` (DateTime), `updated_at` (DateTime)
- **`ChatMessage`**: `id` (Integer), `session_id` (ForeignKey), `role` (`user` | `assistant` | `system`), `content` (Text), `created_at` (DateTime)

### 4. Core Endpoints
- `GET /health`: Returns health status, active models, and timestamp.
- `POST /api/sessions`: Create a new chat session.
- `GET /api/sessions/{id}/messages`: Retrieve message history for a session.
- `POST /api/chat`: Send text prompt, invoke Agentic RAG graph, and return streaming or JSON response.

---

## Verification & Testing
- Run pytest suite: `pytest backend/tests`
- Verify server startup: `uvicorn app.main:app --reload`
- Hit `/health` endpoint via `curl` or browser.
