# Phase 6: Testing, Documentation & Deployment

## Objective
Ensure production-readiness through comprehensive testing, complete documentation, and containerized deployment configuration.

---

## 1. Testing Strategy

### Unit Tests (`backend/tests/`)
- **Database Layer:** Test session/message CRUD operations.
- **RAG Service:** Test document parsing, chunking, embedding similarity search.
- **Agent Graph:** Mock LLM and tools; verify node execution order and state transitions.
- **STT/TTS Services:** Mock audio input; verify output format.

### Integration Tests
- **End-to-End Text Chat:** `POST /api/chat` → agent response → DB persistence.
- **End-to-End Voice Flow:** WebSocket audio round-trip with mocked STT/TTS.
- **Document Upload → Query:** Upload PDF → verify vector store → query retrieval.

### Test Commands
```bash
cd backend && pytest -v --cov=app --cov-report=term-missing
cd frontend && npm run test        # if vitest configured
```

---

## 2. Documentation

### Main README (`README.md`)
- Project overview, architecture diagram, tech stack table.
- Prerequisites: Python 3.11+, Node 20+, FFmpeg, Git.
- **Environment Setup:**
  ```bash
  # Backend
  cd backend
  uv sync
  cp .env.example .env   # Add GROQ_API_KEY, GEMINI_API_KEY
  ```
  ```bash
  # Frontend
  cd frontend && npm install
  ```
- **Running Locally:**
  ```bash
  # Terminal 1 - Backend
  cd backend && uv run uvicorn app.main:app --reload --port 8000
  # Terminal 2 - Frontend
  cd frontend && npm run dev
  ```

### API Documentation
- FastAPI auto-generated Swagger at `http://localhost:8000/docs`.

### Architecture Docs
- `docs/architecture.md`: Detailed component diagram, data flow, sequence diagrams.
- `docs/tech-stack.md`: Justification for each technology choice.
- `docs/project-plan.md`: Phased implementation plan (already created).
- `docs/implementation/`: Phase-specific blueprints.

---

## 3. Deployment Configuration

### Docker Compose (`docker-compose.yml`)
```yaml
version: '3.8'
services:
  backend:
    build: ./backend
    ports: ["8000:8000"]
    volumes:
      - ./backend:/app
      - ./data:/app/data
    env_file: ./backend/.env
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000

  frontend:
    build: ./frontend
    ports: ["5173:5173"]
    volumes:
      - ./frontend:/app
      - /app/node_modules
    command: npm run dev -- --host

  chromadb:
    image: chromadb/chroma:latest
    ports: ["8001:8000"]
    volumes:
      - ./data/chroma_db:/data
```

### Dockerfiles
- **Backend Dockerfile:** Multi-stage build; copy requirements, install, copy source, run uvicorn.
- **Frontend Dockerfile:** Node base, install deps, run `vite preview --host`.

### Production Notes
- **Backend:** Use Gunicorn + Uvicorn workers (`gunicorn -w 4 -k uvicorn.workers.UvicornWorker app.main:app`).
- **Frontend:** Build static assets (`npm run build`), serve via Nginx or Cloudflare Pages / Vercel.
- **ChromaDB:** Run in separate container or use managed vector DB (e.g., Pinecone free tier) for scale.

---

## Verification Checklist
- [ ] All unit tests pass.
- [ ] Integration tests pass.
- [ ] README enables fresh developer to run in < 10 minutes.
- [ ] `docker compose up` brings up full stack.
- [ ] Swagger docs accessible and accurate.
- [ ] Voice chat works across network (WS + TURN if needed).
