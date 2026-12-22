<div align="center">
  <img src="frontend/src/assets/logo-dark.png" alt="Aether Voice" width="320" />
  <p><strong>Voice-Enabled Agentic RAG Platform &amp; Embeddable Website Widget</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white" alt="Python 3.13" />
    <img src="https://img.shields.io/badge/FastAPI-async-009688?logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/LangGraph-Agentic%20RAG-1C3C3C" alt="LangGraph" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript Strict" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite" />
  </p>
</div>

Aether Voice is a full-stack **agentic RAG & neural voice assistant** built with **FastAPI + LangGraph** on the backend, **React 19 + TypeScript (strict) + Tailwind CSS v4 + shadcn/ui** on the frontend, and a drop-in **Shadow DOM embeddable widget** (`widget.js`). It features real-time SSE token streaming with live tool telemetry, WebSocket neural voice (`faster-whisper` STT + `Piper` TTS), owner-scoped multi-turn session management, SSRF-safe web & document ingestion with URL citations, and role-based access control (RBAC).

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["Clients"]
    Web["React 19 Web App\n(frontend/src/main.tsx)"]
    Widget["Embeddable Widget\n(Shadow DOM widget.js)"]
  end

  subgraph API["FastAPI Backend (backend/app/)"]
    Auth["Auth & RBAC\n(/api/auth/*)"]
    Chat["Chat & SSE Stream\n(/api/chat/*)"]
    RAG["Admin RAG API\n(/api/rag/*)"]
    Voice["Speech & WS Voice\n(/api/speech/*, /api/ws/voice)"]
    Health["Health Probes\n(/health, /health/live, /health/ready)"]
  end

  subgraph Core["AI & Persistence"]
    Graph["LangGraph StateGraph\n(Groq LLM + Tools)"]
    Chroma["ChromaDB (cosine)\nall-MiniLM-L6-v2"]
    DB["Async SQLite\n(SQLModel)"]
    STT["faster-whisper STT"]
    TTS["Piper ONNX TTS"]
  end

  Web --> Auth & Chat & RAG & Voice
  Widget --> Auth & Chat
  Chat --> Graph
  Chat --> DB
  Graph --> Chroma
  RAG --> Chroma
  Voice --> STT & TTS & Chat
  Health --> DB
```

---

## Key Features

### Backend (`backend/app/`)
- **Agentic RAG & Tool Use:** LangGraph `StateGraph` orchestrating `rag_search_tool`, AST-safe `calculator_tool`, and `current_time_tool` with structured `SourceCitation` extraction for URL-backed answers.
- **Real-Time SSE Streaming:** `POST /api/chat/stream` emits `token`, `tool_start`, `tool_end`, `done`, and `error` events, with `asyncio.shield` persistence on cancelled turns and `MAX_HISTORY_CHARS` token-budget trimming.
- **Neural Voice Pipeline:** REST STT/TTS endpoints (`/api/speech/stt`, `/api/speech/tts`) powered by `faster-whisper` and `Piper` ONNX, plus hardened WebSocket voice sessions (`/api/ws/voice`) with origin checks, rate limiting, optional JWT auth, UUID session IDs, and graceful TTS/STT error handling.
- **RAG Document Lifecycle & Security:** Supports `.pdf`, `.docx`, `.txt`, and `.md` uploads, SSRF-protected web URL ingestion (blocks private/loopback/link-local IPs and validates redirects), cosine-space **ChromaDB** relevance filtering (`RAG_MIN_RELEVANCE_SCORE`, applied to new collections — existing persisted collections retain their original distance space until re-indexed), and admin-only document listing/deletion.
- **RBAC, Multi-Tenancy & Hardening:** HS256 JWT authentication with `admin`/`user`/`guest` roles, owner-scoped chat sessions (`PATCH`/`DELETE` require `get_current_principal`), bounded sliding-window rate limiting on login/chat/widget/WS (`TRUST_PROXY_HEADERS` applies to HTTP rate limiting; WebSocket rate limiting currently uses `websocket.client.host`), startup validation rejecting default secrets when `APP_ENV=production`, sanitized `X-Request-ID` logging middleware, and `/health/live` + `/health/ready` probes.

### Frontend (`frontend/src/`)
- **Three-Layer Design System:** Primitive → Semantic → Component CSS custom properties in [`globals.css`](frontend/src/styles/globals.css) with dark/light theme persistence and accessible contrast tokens (`--accent-ink`, `--success`, `--warning`, `--destructive-ink`, `--surface-code`).
- **Real-Time Chat UX:** Incremental SSE streaming with live tool-execution status (`role="status"`), **Stop generating** (`AbortController` + `speechSynthesis.cancel()`), **Retry** (deduplicating failed turns), GFM Markdown, copyable code blocks, **KaTeX** math, and XSS-safe URL rendering (`toSafeHttpUrl`).
- **Session Management:** Filterable sidebar with inline rename and two-step delete confirmation keyed by numeric session ID, synced across browser tabs on auth token changes.
- **Neural Voice Mode:** Spatial `VoiceOrb` (`<canvas>`) + `VoiceStageOverlay` wired to `/api/ws/voice` with `MediaRecorder` streaming, ordered `end_stream` flushing, Piper WAV playback, and barge-in interruption.
- **Modular Admin Console:** Lazy-loaded `KnowledgeBasePanel` split into `DocumentUploadDropzone` (client-side extension/size validation), `UrlIngestCard`, `RagSearchSection` (with empty-state feedback), and `IndexedSourcesCard` (inline delete confirmation), powered by `useKnowledgeBase`.
- **Embeddable Website Widget (`widget.js`):** Isolated Shadow DOM bundle with inlined app + KaTeX styles, relative/HTTPS `data-api-base` support, focus restoration, and `window.VoiceAgentWidget` (`open`, `close`, `toggle`, `setTheme`, `destroy`).

---

## API Overview

| Group | Method | Endpoint | Auth | Description |
|---|---|---|---|---|
| **Health** | `GET` | `/health`, `/health/live` | Public | Liveness check |
| **Health** | `GET` | `/health/ready` | Public | Readiness check (DB `SELECT 1`) |
| **Auth** | `POST` | `/api/auth/login` | Public (rate-limited) | Admin JWT login |
| **Auth** | `POST` | `/api/auth/widget-token` | Public (origin + rate-limited) | Scoped widget guest token |
| **Auth** | `GET` | `/api/auth/me` | Authenticated | Current principal info |
| **Chat** | `POST` | `/api/chat` | Optional (rate-limited) | Non-streaming agent turn |
| **Chat** | `POST` | `/api/chat/stream` | Optional (rate-limited) | SSE streaming turn + tool events |
| **Chat** | `GET` | `/api/chat/sessions` | Optional | List owner-scoped sessions |
| **Chat** | `GET` | `/api/chat/sessions/{id}/messages` | Optional | Fetch session history |
| **Chat** | `PATCH` | `/api/chat/sessions/{id}` | Authenticated | Rename session (unique per owner) |
| **Chat** | `DELETE` | `/api/chat/sessions/{id}` | Authenticated | Delete session & messages (`204`) |
| **RAG** | `POST` | `/api/rag/upload` | `admin` | Upload & index document |
| **RAG** | `POST` | `/api/rag/ingest-url` | `admin` | SSRF-safe web URL ingestion |
| **RAG** | `GET` | `/api/rag/search` | `admin` | Similarity search with threshold |
| **RAG** | `GET` | `/api/rag/documents` | `admin` | List indexed sources & chunk counts |
| **RAG** | `DELETE` | `/api/rag/documents?source=...` | `admin` | Delete indexed source chunks |
| **Speech** | `POST` | `/api/speech/stt` | Optional | Transcribe audio (`faster-whisper`) |
| **Speech** | `POST` | `/api/speech/tts` | Optional | Synthesize speech (`Piper` WAV) |
| **Voice** | `WS` | `/api/ws/voice` | Optional (`?token=`) | Real-time neural voice session |

---

## Project Structure

```text
├── .github/workflows/ci.yml # Parallel backend + frontend CI pipeline
├── backend/
│   ├── app/
│   │   ├── agent/           # LangGraph StateGraph, state, and read-only tools
│   │   ├── core/            # Config, DB, DI, JWT security, rate limiter, middleware, logging
│   │   ├── models/          # SQLModel ORM models (ChatSession, ChatMessage)
│   │   ├── repositories/    # Async SQLAlchemy data access
│   │   ├── routers/         # Thin HTTP & WebSocket routers (health, auth, chat, rag, speech, ws)
│   │   ├── schemas/         # Pydantic v2 request/response contracts
│   │   ├── services/        # Chat, RAG, STT, TTS, VoiceSession, URL loader, parser, storage
│   │   └── tests/           # Pytest suite (40 tests)
│   ├── .env.example
│   └── pyproject.toml
├── frontend/
│   ├── public/              # App icon & embed-demo.html
│   ├── src/
│   │   ├── components/      # ui/, chat/, voice/, layout/, admin/, widget/
│   │   ├── guards/          # RequireRole RBAC guard
│   │   ├── hooks/           # useKnowledgeBase, useNeuralVoice, useVoiceInput
│   │   ├── lib/             # audio.ts, errors.ts, storage.ts, url.ts, utils.ts
│   │   ├── services/        # Typed ApiClient (timeouts, abort, SSE, 204 safety)
│   │   ├── store/           # Zustand stores (authStore, chatStore)
│   │   ├── styles/          # Three-layer design tokens (globals.css)
│   │   ├── main.tsx         # Standalone web app entry
│   │   └── widget.tsx       # Shadow DOM embed widget entry
│   ├── tsconfig*.json       # Strict TS project references (app, node, test)
│   └── vite.config.ts
├── docs/                    # Architecture, backend, frontend, and RBAC guides
└── index.html               # Local host-site embed test page
```

---

## Quick Start

### 1. Backend (FastAPI)

```bash
cd backend
cp .env.example .env
# Set GROQ_API_KEY and override JWT_SECRET_KEY / ADMIN_PASSWORD in .env

uv sync --dev
uv run uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs are available at `http://localhost:8000/docs`.

### 2. Frontend (Web App)

```bash
cd frontend
pnpm install
pnpm dev
```

Open `http://localhost:5173` (the Vite dev server proxies `/api` including WebSockets and `/health` to `http://127.0.0.1:8000`).

### 3. Embeddable Widget (`widget.js`)

```bash
cd frontend
pnpm run build:widget
```

Embed on any page (see [`index.html`](index.html) for a working local demo):

```html
<script
  src="./frontend/dist-widget/widget.js"
  data-api-base="http://127.0.0.1:8000"
  data-site-key="pub_site_dev"
  data-theme="dark"
  data-position="bottom-right"
  data-title="Aether Voice Support"
></script>
```

Programmatic control:

```js
window.VoiceAgentWidget?.open();
window.VoiceAgentWidget?.close();
window.VoiceAgentWidget?.toggle();
window.VoiceAgentWidget?.setTheme('light');
window.VoiceAgentWidget?.destroy();
```

---

## Environment Variables (`backend/.env`)

See [`backend/.env.example`](backend/.env.example) for the complete template matching [`backend/app/core/config.py`](backend/app/core/config.py). Key variables:

| Variable | Default | Description |
|---|---|---|
| `APP_ENV` | `development` | `development` \| `staging` \| `production` |
| `GROQ_API_KEY` | `None` | Groq API key for LLM inference |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq model identifier |
| `MAX_HISTORY_MESSAGES` | `20` | Max recent messages loaded per turn |
| `MAX_HISTORY_CHARS` | `12000` | Character budget for history trimming |
| `DATABASE_URL` | `sqlite+aiosqlite:///./data/app.db` | Async database connection string |
| `CHROMA_PERSIST_DIR` | `./data/chroma_db` | ChromaDB persistence directory |
| `RAG_MIN_RELEVANCE_SCORE` | `0.25` | Minimum cosine relevance score (`0` disables filtering) |
| `STT_MODEL_NAME` | `small` | `faster-whisper` model (`tiny` \| `base` \| `small` \| `medium` \| `large-v3`) |
| `TTS_VOICE` | `en_US-lessac-medium` | Piper TTS voice identifier |
| `JWT_SECRET_KEY` | dev secret | HS256 signing secret (required ≥32 chars in production) |
| `ADMIN_USERNAME` | `admin` | Admin login username |
| `ADMIN_PASSWORD` | `admin123` | Admin password (plaintext or bcrypt hash; must override in production) |
| `WIDGET_SITE_KEY` | `pub_site_dev` | Public site key for widget guest tokens |
| `RATE_LIMIT_CHAT_PER_MINUTE` | `30` | Per-client sliding-window request limit |
| `TRUST_PROXY_HEADERS` | `false` | Honor `X-Forwarded-For` behind a reverse proxy |
| `BACKEND_ORIGINS` | local dev defaults | Comma-separated CORS/WS allowed origins |

---

## Verification & CI

All checks run automatically via [`.github/workflows/ci.yml`](.github/workflows/ci.yml) on every push and pull request to `main`.

### Backend (`backend/`)
```bash
cd backend
uv run ruff check .
uv run mypy app
uv run pytest -v
```
*(40 tests passing, 0 lint/type issues)*

### Frontend (`frontend/`)
```bash
cd frontend
./node_modules/.bin/oxlint
./node_modules/.bin/oxfmt --check
pnpm run typecheck
pnpm test
pnpm run build
pnpm run build:widget
```
*(6 test files / 17 tests passing, strict `tsc -b`, 0 lint/format issues)*

---

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — System architecture overview
- [`docs/best-practices.md`](docs/best-practices.md) — Backend & frontend coding standards
- [`docs/backend/rbac-auth-plan.md`](docs/backend/rbac-auth-plan.md) — RBAC & authentication design
- [`docs/backend/phase-4-voice.md`](docs/backend/phase-4-voice.md) — STT, TTS & WebSocket voice design
- [`docs/frontend/embed-widget-plan.md`](docs/frontend/embed-widget-plan.md) — Shadow DOM widget architecture
