<div align="center">
  <img src="frontend/src/assets/logo-dark.png" alt="Aether Voice" width="320" />
  <p><strong>Voice-Enabled Agentic RAG Assistant & Embeddable Website Chatbot</strong></p>
</div>

Aether Voice combines a **FastAPI + LangGraph** agentic RAG backend with a **React 19 + shadcn/ui + Tailwind CSS v4** workspace and a **Shadow DOM embeddable widget** (`widget.js`). It supports multi-turn conversation persistence, document & web URL ingestion with automatic URL citations, browser voice interaction, and role-based access control (RBAC).

---

## Key Features

- **Agentic RAG & Tool Use (`backend/app/agent/`)**
  - LangGraph `StateGraph` orchestrating `rag_search_tool`, AST-safe `calculator_tool`, and `current_time_tool`.
  - Persistent **ChromaDB** vector store with local `all-MiniLM-L6-v2` embeddings.
  - Supports `.pdf`, `.docx`, `.txt`, `.md` file uploads (`POST /api/rag/upload`) and web page indexing (`POST /api/rag/ingest-url`).
  - Returns structured `SourceCitation` links (`source`, `url`, `title`) whenever answers use retrieved URLs.
- **Role-Based Access Control (`backend/app/core/security.py`)**
  - HS256 JWT authentication (`POST /api/auth/login`) for `admin` operators.
  - Origin-checked, rate-limited guest tokens (`POST /api/auth/widget-token`) for embedded website widgets.
  - Router-level `require_role("admin")` protection on all `/api/rag/*` endpoints; the LangGraph agent only exposes read-only tools.
- **Next-Gen Frontend & Voice Experience (`frontend/src/`)**
  - **shadcn/ui** primitives (`Button`, `Input`, `Textarea`, `Card`, `Badge`, `Dialog`) + **Tailwind CSS v4** + **Zustand** + **Motion**.
  - **Harmonic `VoiceOrb`** (`<canvas>`) and **Immersive Voice Mode** driven by Web Audio `AnalyserNode` + `SpeechRecognition` + `speechSynthesis`.
  - GFM Markdown, copyable code blocks, and **KaTeX** math rendering.
  - Lazy-loaded **Admin Knowledge Base Console** (`KnowledgeBasePanel`) excluded from `widget.js`.
- **Embeddable Website Widget (`frontend/dist-widget/widget.js`)**
  - Drop-in `<script>` tag mounting inside an isolated **Shadow DOM** (`<voice-agent-widget>`) with `window.VoiceAgentWidget` (`open`, `close`, `toggle`, `setTheme`).

---

## Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── agent/          # LangGraph StateGraph, state, and tools
│   │   ├── core/           # Config, async SQLite DB, JWT security, rate limiting, logging, exceptions
│   │   ├── models/         # SQLModel ORM models (ChatSession, ChatMessage)
│   │   ├── repositories/   # Data access layer
│   │   ├── routers/        # Thin HTTP routers (health, auth, chat, rag)
│   │   ├── schemas/        # Pydantic request/response contracts
│   │   ├── services/       # ChatService, ChromaRAGService, DocumentParser, storage, URL loader
│   │   └── tests/          # Pytest suite (auth/RBAC, chat, RAG, services, tools)
│   └── pyproject.toml
├── frontend/
│   ├── public/             # App icon & embed-demo.html
│   ├── src/
│   │   ├── components/     # ui/, chat/, voice/, layout/, admin/, widget/
│   │   ├── guards/         # RequireRole RBAC guard
│   │   ├── hooks/          # useVoiceInput (AnalyserNode + SpeechRecognition)
│   │   ├── services/       # Typed ApiClient
│   │   ├── store/          # Zustand stores (authStore, chatStore)
│   │   ├── main.tsx        # Standalone web app entry
│   │   └── widget.tsx      # Shadow DOM embed widget entry
│   └── vite.config.ts
├── docs/
│   ├── backend/            # Backend phase & RBAC architecture docs
│   └── frontend/           # Next-gen UI & embed widget docs
└── index.html              # Local host-site embed test page
```

---

## Quick Start

### 1. Backend (FastAPI)

```bash
cd backend
cp .env.example .env
# Add your GROQ_API_KEY and override ADMIN_PASSWORD / JWT_SECRET_KEY in .env

uv sync
uv run uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Web App)

```bash
cd frontend
pnpm install
pnpm dev
```

Open `http://localhost:5173`.

### 3. Embeddable Widget (`widget.js`)

Build the standalone widget bundle:

```bash
cd frontend
pnpm build:widget
```

Embed on any HTML page (see [index.html](index.html) for a working local example):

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

---

## Environment Variables (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `GROQ_API_KEY` | `None` | Groq API key for LLM inference |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq model identifier |
| `DATABASE_URL` | `sqlite+aiosqlite:///./data/app.db` | Async database URL |
| `CHROMA_PERSIST_DIR` | `./data/chroma_db` | ChromaDB persistence path |
| `JWT_SECRET_KEY` | dev secret | Secret key for signing HS256 JWTs |
| `ADMIN_USERNAME` | `admin` | Admin login username |
| `ADMIN_PASSWORD` | `admin123` | Admin password (plaintext or bcrypt hash) |
| `WIDGET_SITE_KEY` | `pub_site_dev` | Public site key for widget guest tokens |
| `WIDGET_ALLOWED_ORIGINS` | `""` (allow all in dev) | Comma-separated allowed widget origins |
| `BACKEND_ORIGINS` | localhost ports (`3000`, `5173`, `5500`, `8000`) | Comma-separated CORS origins |

---

## Verification

### Backend
```bash
cd backend
uv run ruff check .
uv run mypy app
uv run pytest -v
```

### Frontend
```bash
cd frontend
pnpm lint
pnpm build
pnpm build:widget
```
