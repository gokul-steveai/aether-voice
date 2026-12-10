# Skills & Tooling Reference

This document catalogs the key libraries, frameworks, CLI tools, and external APIs used in the project, with version pins, installation commands, and usage patterns.

---

## Backend (Python)

| Category | Tool / Library | Version | Install | Purpose |
|----------|----------------|---------|---------|---------|
| **Web Framework** | FastAPI | ≥0.115.0 | `uv add fastapi` | ASGI API framework |
| **ASGI Server** | Uvicorn | ≥0.30.0 | `uv add "uvicorn[standard]"` | Production ASGI server |
| **Validation** | Pydantic | ≥2.8.0 | `uv add pydantic` | Data validation & settings |
| **Settings** | Pydantic Settings | ≥2.3.0 | `uv add pydantic-settings` | `.env` config management |
| **ORM** | SQLModel | ≥0.0.22 | `uv add sqlmodel` | Type-safe SQLAlchemy models |
| **Migrations** | Alembic | ≥1.13.0 | `uv add alembic` | DB schema migrations |
| **LLM API** | Groq | ≥0.4.0 | `uv add groq` | Free-tier LLM (Llama 3.x) |
| **LLM API** | Google Generative AI | ≥0.7.0 | `uv add google-generativeai` | Free-tier Gemini models |
| **Embeddings** | Sentence Transformers | ≥3.0.0 | `uv add sentence-transformers` | Local embeddings (MiniLM) |
| **Vector DB** | ChromaDB | ≥0.5.0 | `uv add chromadb` | Persistent vector store |
| **Agent Framework** | LangGraph | ≥0.2.0 | `uv add langgraph` | Agent orchestration |
| **Agent Framework** | LangChain | ≥0.3.0 | `uv add langchain langchain-community` | Tools, prompts, chains |
| **STT** | faster-whisper | ≥1.0.3 | `uv add faster-whisper` | Local Whisper (CTranslate2) |
| **TTS** | kokoro-onnx | Latest | `uv add kokoro-onnx` | Local TTS (ONNX runtime) |
| **TTS Alt** | piper-tts | Latest | `uv add piper-tts` | Alternative local TTS |
| **Audio Utils** | soundfile | ≥0.12.1 | `uv add soundfile` | Audio I/O |
| **Audio Utils** | pydub | ≥0.25.1 | `uv add pydub` | Audio format conversion |
| **FFmpeg** | ffmpeg-python | ≥0.2.0 | `uv add ffmpeg-python` | FFmpeg wrapper |
| **HTTP Client** | httpx | ≥0.27.0 | `uv add httpx` | Async HTTP requests |
| **Testing** | pytest | ≥8.2.0 | `uv add --dev pytest pytest-asyncio` | Test framework |
| **Mocking** | pytest-mock | ≥3.14.0 | `uv add --dev pytest-mock` | Mock fixtures |
| **HTTP Mock** | respx | ≥0.21.0 | `uv add --dev respx` | HTTP mocking for tests |
| **Lint/Format** | ruff | ≥0.6.0 | `uv add --dev ruff` | Fast Python linter/formatter |
| **Type Check** | mypy | ≥1.10.0 | `uv add --dev mypy` | Static type checker |

---

## Frontend (TypeScript/React)

| Category | Tool / Library | Version | Install | Purpose |
|----------|----------------|---------|---------|---------|
| **Build** | Vite | ≥6.0.0 | `npm create vite@latest` | Fast dev server & bundler |
| **Framework** | React | ≥19.0.0 | `npm install react react-dom` | UI library |
| **Language** | TypeScript | ≥5.5.0 | `npm install -D typescript` | Type-safe JavaScript |
| **Styling** | Tailwind CSS | ≥4.0.0 | `npm install -D tailwindcss @tailwindcss/vite` | Utility-first CSS |
| **State** | Zustand | ≥5.0.0 | `npm install zustand` | Lightweight state mgmt |
| **Icons** | Lucide React | ≥0.4.0 | `npm install lucide-react` | Clean SVG icons |
| **Utils** | clsx, tailwind-merge | Latest | `npm install clsx tailwind-merge` | Conditional classNames |
| **Markdown** | react-markdown | ≥9.0.0 | `npm install react-markdown rehype-raw` | MD rendering |
| **Date** | date-fns | ≥4.0.0 | `npm install date-fns` | Date formatting |
| **Lint** | oxlint | ≥1.0.0 | `npm install -D oxlint` | Fast TS/JS linter |
| **Format** | Prettier | ≥3.3.0 | `npm install -D prettier` | Code formatter |
| **Type Check** | tsc | ≥5.5.0 | `npm install -D typescript` | TypeScript compiler |
| **Test** | Vitest | ≥2.0.0 | `npm install -D vitest @testing-library/react` | Unit/integration testing |

---

## External APIs (Free Tier)

| Provider | Model(s) | Free Quota | Signup | Notes |
|----------|----------|------------|--------|-------|
| **Groq** | `llama-3.3-70b-versatile`, `llama-3.1-8b-instant`, `mixtral-8x7b-32768` | 14,400 req/day, 30k tokens/min | console.groq.com | Fastest inference, OpenAI-compatible |
| **Google Gemini** | `gemini-1.5-flash`, `gemini-1.5-pro` | 1,500 req/day (flash), 50 req/day (pro) | aistudio.google.com | Multimodal, large context |
| **OpenRouter** | Various (incl. free models) | Varies by model | openrouter.ai | Unified API for many models |
| **Hugging Face** | Inference API (free tier) | 30k tokens/month | huggingface.co | Model hosting, embeddings |

---

## System Dependencies

| Tool | Version | Install (Ubuntu/Debian) | Install (macOS) | Purpose |
|------|---------|-------------------------|-----------------|---------|
| **Python** | 3.11+ | `apt install python3.11 python3.11-venv` | `brew install python@3.11` | Runtime |
| **Node.js** | 20+ (LTS) | `curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash - && apt install nodejs` | `brew install node@20` | Frontend toolchain |
| **FFmpeg** | 6+ | `apt install ffmpeg` | `brew install ffmpeg` | Audio conversion (STT/TTS) |
| **Git** | Latest | `apt install git` | `brew install git` | Version control |
| **Docker** | Latest | `curl -fsSL get.docker.com | sh` | `brew install --cask docker` | Containerization |
| **Docker Compose** | v2+ | Included with Docker | Included | Multi-container orchestration |

---

## Development Commands Reference

### Backend
```bash
# Setup with uv
cd backend
uv sync
cp .env.example .env   # Edit with API keys

# Add packages
uv add <package_name>
uv add --dev <dev_package_name>

# Run dev server
uv run uvicorn app.main:app --reload --port 8000

# Run tests
uv run pytest -v --cov=app

# Lint & format
uv run ruff check --fix .
uv run ruff format .

# Type check
uv run mypy app/

# DB migrations
uv run alembic revision --autogenerate -m "description"
uv run alembic upgrade head
```

### Frontend
```bash
# Setup
cd frontend && npm install

# Dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Lint
npm run lint

# Type check
npm run typecheck  # or: npx tsc --noEmit

# Format
npx prettier --write .
```

### Docker
```bash
# Build & run all services
docker compose up --build

# Run in background
docker compose up -d

# View logs
docker compose logs -f backend

# Stop
docker compose down

# Clean volumes
docker compose down -v
```

---

## Project-Specific Scripts

Create these in `package.json` (frontend) or as shell scripts:

### Backend `scripts/`
- `scripts/dev.sh`: Start uvicorn with reload + env loading
- `scripts/test.sh`: Run pytest with coverage
- `scripts/migrate.sh`: Run alembic upgrade

### Frontend `package.json` scripts additions
```json
{
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:ui": "vitest --ui"
  }
}
```

---

## Debugging Tips

### Backend
- **VS Code Launch Config:** Attach to uvicorn `--reload` via `debugpy`.
- **Hot Reload:** Uvicorn `--reload` watches `app/` by default.
- **SQL Debug:** Set `echo=True` in `create_engine()` for SQL logging.
- **LangGraph Debug:** Use `graph.get_graph().draw_mermaid()` to visualize.

### Frontend
- **React DevTools:** Browser extension for component inspection.
- **Redux DevTools:** Works with Zustand via `devtools` middleware.
- **Network Tab:** Inspect WebSocket frames (WS → Messages).

---

## Useful Resources

- **FastAPI Docs:** https://fastapi.tiangolo.com/
- **LangGraph Docs:** https://langchain-ai.github.io/langgraph/
- **Groq API Docs:** https://console.groq.com/docs/overview
- **faster-whisper:** https://github.com/SYSTRAN/faster-whisper
- **Kokoro TTS:** https://github.com/nazdridoy/kokoro-onnx
- **ChromaDB:** https://docs.trychroma.com/
- **Tailwind CSS v4:** https://tailwindcss.com/docs
- **Zustand:** https://github.com/pmndrs/zustand
