# Technology Stack Reference

This document captures the complete technology stack for the Voice-Enabled Agentic RAG Chatbot, with version pins, rationale, and integration notes.

---

## Core Stack Overview

| Layer | Technology | Version | License | Cost |
|-------|------------|---------|---------|------|
| **Frontend Framework** | React | 19.x | MIT | Free |
| **Build Tool** | Vite | 6.x | MIT | Free |
| **Language** | TypeScript | 5.5+ | Apache 2.0 | Free |
| **Styling** | Tailwind CSS | 4.x | MIT | Free |
| **State Management** | Zustand | 5.x | MIT | Free |
| **Backend Framework** | FastAPI | 0.115+ | MIT | Free |
| **ASGI Server** | Uvicorn | 0.30+ | BSD-3 | Free |
| **Validation/Settings** | Pydantic / Pydantic-Settings | 2.8+ / 2.3+ | MIT | Free |
| **ORM** | SQLModel | 0.0.22+ | MIT | Free |
| **Migrations** | Alembic | 1.13+ | MIT | Free |
| **Agent Orchestration** | LangGraph | 0.2+ | MIT | Free |
| **LLM Framework** | LangChain | 0.3+ | MIT | Free |
| **Vector Database** | ChromaDB | 0.5+ | Apache 2.0 | Free |
| **Embeddings** | Sentence Transformers | 3.0+ | Apache 2.0 | Free |
| **STT** | faster-whisper | 1.0+ | MIT | Free |
| **TTS** | Kokoro (kokoro-onnx) | Latest | Apache 2.0 | Free |
| **TTS Alternative** | Piper TTS | Latest | MIT | Free |
| **LLM Provider (Primary)** | Groq API | - | Proprietary | Free Tier |
| **LLM Provider (Secondary)** | Google Gemini API | - | Proprietary | Free Tier |
| **LLM Provider (Tertiary)** | OpenRouter | - | Proprietary | Free Tier |

---

## Detailed Component Specifications

### Frontend

#### React 19 + TypeScript 5.5
- **Why:** Latest concurrent features, improved hydration, strict type safety.
- **Key Features Used:** `useOptimistic`, `useActionState`, Server Components (future), strict `tsconfig.json`.

#### Vite 6
- **Why:** Instant HMR, optimized builds, first-class TS support, plugin ecosystem.
- **Plugins:** `@vitejs/plugin-react`, `@tailwindcss/vite`.

#### Tailwind CSS 4
- **Why:** Zero-runtime, utility-first, design system enforcement, OKLCH color space.
- **Integration:** Vite plugin (`@tailwindcss/vite`), CSS-first config.

#### Zustand 5
- **Why:** ~1KB, hooks-based, no providers, DevTools middleware, TypeScript native.
- **Pattern:** Single store with slices per domain (chat, voice, UI).

#### Lucide React
- **Why:** Clean, consistent SVG icons, tree-shakeable, React-native components.

#### clsx + tailwind-merge
- **Why:** Conditional classNames without className string manipulation bugs.

---

### Backend

#### FastAPI 0.115+
- **Why:** Native async, automatic OpenAPI/Swagger, Pydantic integration, dependency injection.
- **Key Features:** `APIRouter` modularity, `Depends` for DI, lifespan events, WebSocket support.

#### Pydantic 2 + Pydantic-Settings
- **Why:** 10-20x faster than v1, Rust core, `BaseSettings` for `.env` loading with validation.

#### SQLModel / SQLAlchemy 2.0
- **Why:** Single source of truth for DB models and Pydantic schemas, type-safe queries.
- **Dialect:** SQLite (dev), PostgreSQL (prod via asyncpg).

#### Alembic
- **Why:** Standard migration tool for SQLAlchemy, auto-generate from model changes.

#### LangGraph 0.2+
- **Why:** Graph-based agent orchestration, built-in checkpointing, streaming, human-in-the-loop.
- **State:** `MessagesState` with custom fields for RAG context, session ID.

#### LangChain 0.3+ (Community)
- **Why:** Tool abstractions, prompt templates, document loaders, text splitters.
- **Used Components:** `RecursiveCharacterTextSplitter`, `Document` schema, tool decorators.

#### ChromaDB 0.5+
- **Why:** Persistent local vector store, metadata filtering, HTTP server mode, Python client.
- **Collection Strategy:** One collection per user/project; cosine similarity.

#### Sentence Transformers 3.0+
- **Model:** `all-MiniLM-L6-v2` (384-dim, 22M params, ~80 MB)
- **Why:** Best speed/quality tradeoff for English, runs on CPU, no GPU needed.
- **Alternative:** `bge-small-en-v1.5` (better retrieval), `e5-small-v2` (multilingual).

#### faster-whisper 1.0+
- **Model:** `base` (74M) or `small` (244M) - CTranslate2 quantized (int8)
- **Why:** 4x faster than OpenAI Whisper, same accuracy, lower VRAM.
- **Input:** 16kHz mono PCM/WAV; output: segments with timestamps.

#### Kokoro TTS (kokoro-onnx)
- **Model:** `kokoro-v1.0.onnx` (82M params) + voices JSON
- **Why:** Apache 2.0, ONNX Runtime (cross-platform), 24kHz, multiple voices, streaming.
- **Voices:** `af_heart` (default female), `am_michael` (male), `bf_emma` (British), etc.

#### Piper TTS (Alternative)
- **Model:** `en_US-lessac-medium.onnx` or similar
- **Why:** Very fast, many voices, MIT license, standalone binary available.

---

### LLM Providers (Free Tier Comparison)

| Feature | Groq | Google Gemini | OpenRouter |
|---------|------|---------------|------------|
| **Models** | Llama 3.3 70B, 3.1 8B, Mixtral 8x7B | Gemini 1.5 Flash, 1.5 Pro | 100+ (incl. free) |
| **Context Window** | 128K (70B), 128K (8B) | 1M (Flash), 2M (Pro) | Varies by model |
| **Rate Limits** | 30k TPM, 14.4k RPM (dev) | 1.5k RPM (Flash), 50 RPM (Pro) | Varies |
| **Tool Calling** | ✅ Native | ✅ Native | ✅ Via provider |
| **Streaming** | ✅ SSE | ✅ SSE | ✅ SSE |
| **OpenAI Compat** | ✅ Full | ❌ (own SDK) | ✅ Full |
| **Best For** | Speed, tool calling, agents | Long context, multimodal | Model variety |
| **Signup** | console.groq.com | aistudio.google.com | openrouter.ai |

**Recommendation:** Use Groq as primary (fastest, OpenAI-compatible), Gemini as fallback for long context.

---

## Development Tooling

| Tool | Purpose | Config |
|------|---------|--------|
| **ruff** | Python lint/format (replaces Black, isort, flake8) | `pyproject.toml` |
| **mypy** | Python static type checking | `pyproject.toml` |
| **pytest** | Python testing | `pytest.ini` |
| **pytest-asyncio** | Async test support | auto |
| **oxlint** | TS/JS linting (fast, Rust-based) | `.oxlintrc.json` |
| **prettier** | Code formatting | `.prettierrc` |
| **typescript** | TS type checking | `tsconfig.json` |
| **vitest** | Frontend unit/integration testing | `vitest.config.ts` |
| **husky** | Git hooks | `.husky/` |
| **lint-staged** | Pre-commit linting | `package.json` |

---

## Infrastructure & Deployment

| Tool | Purpose |
|------|---------|
| **Docker** | Containerization |
| **Docker Compose** | Local multi-service orchestration |
| **GitHub Actions** | CI/CD (lint, test, build, deploy) |
| **nginx** | Production static file serving + reverse proxy |

---

## System Requirements

### Minimum (Development)
- **CPU:** 2 cores (x86_64 or ARM64)
- **RAM:** 8 GB (4 GB for models + 4 GB for OS/IDE)
- **Disk:** 10 GB free (models, venv, node_modules, ChromaDB)
- **OS:** Linux, macOS, Windows (WSL2 recommended)
- **GPU:** Optional (CUDA for faster STT/TTS/embeddings)

### Recommended (Smooth Experience)
- **CPU:** 4+ cores
- **RAM:** 16 GB+
- **Disk:** 20 GB+ SSD
- **GPU:** NVIDIA RTX 3060 12GB+ (CUDA 12.x) for faster inference

---

## Model Storage Estimates

| Model | Size (Disk) | RAM (CPU) | VRAM (GPU) |
|-------|-------------|-----------|------------|
| all-MiniLM-L6-v2 | ~90 MB | ~200 MB | ~500 MB |
| faster-whisper base (int8) | ~140 MB | ~500 MB | ~1 GB |
| faster-whisper small (int8) | ~480 MB | ~1 GB | ~2 GB |
| Kokoro v1.0 ONNX | ~160 MB | ~300 MB | ~500 MB |
| Piper voice (medium) | ~100 MB | ~200 MB | ~300 MB |
| ChromaDB (10k docs) | ~500 MB | N/A | N/A |
| **Total** | **~1.5 GB** | **~2.2 GB** | **~4.3 GB** |

---

## API Keys Required (Free Tier)

| Key | Service | Where to Get | Used By |
|-----|---------|--------------|---------|
| `GROQ_API_KEY` | Groq | https://console.groq.com/keys | Primary LLM |
| `GEMINI_API_KEY` | Google AI Studio | https://aistudio.google.com/apikey | Fallback LLM |
| `OPENROUTER_API_KEY` | OpenRouter | https://openrouter.ai/keys | Tertiary LLM |

---

## Version Pinning Strategy

- **Runtime Dependencies:** Pinned to minor (`~=`) in `requirements.txt` / `package.json`
- **Development Dependencies:** Pinned to patch (`==`) in lock files
- **Models:** Explicit version in code/config (e.g., `all-MiniLM-L6-v2`, `kokoro-v1.0.onnx`)
- **Python:** `python_version >= "3.11"` in `pyproject.toml`
- **Node:** `engines: { "node": ">=20" }` in `package.json`

---

## License Compliance

All selected libraries use permissive licenses (MIT, Apache 2.0, BSD-3). No GPL or copyleft dependencies in the core stack. Model weights (Whisper, Kokoro, Sentence Transformers) are released under MIT/Apache 2.0 compatible licenses allowing commercial use.
