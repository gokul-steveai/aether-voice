# Engineering Best Practices & Architecture Standards

This document defines the engineering standards, conventions, and best practices for the Voice-Enabled Agentic RAG Chatbot project.

---

## 1. Code Style & Quality

### Python (Backend)
- **Formatter:** `ruff format` (Black-compatible, fast)
- **Linter:** `ruff check` with strict rules (`E`, `F`, `I`, `UP`, `B`, `C4`, `SIM`, `T20`, `PTH`, `ERA`, `PD`, `PGH`, `PL`, `TRY`, `NPY`, `RUF`)
- **Type Checking:** `mypy --strict` on all `app/` code
- **Naming:** `snake_case` for functions/variables, `PascalCase` for classes, `UPPER_SNAKE_CASE` for constants
- **Docstrings:** Google-style for all public functions, classes, modules
- **Imports:** Grouped (stdlib → third-party → local), alphabetical within groups

### TypeScript / React (Frontend)
- **Formatter:** `prettier` (single quotes, trailing commas, 100 char line width)
- **Linter:** `oxlint` (or `eslint` with `typescript-eslint`, `react-hooks`, `jsx-a11y`)
- **Type Checking:** `tsc --noEmit` in CI
- **Naming:** `camelCase` for vars/functions, `PascalCase` for components/types, `kebab-case` for files
- **Component Pattern:** Functional components with `React.FC` or implicit return; strict props interfaces

---

## 2. Architecture Principles

### Separation of Concerns
- **Routes** (`routers/`): Thin HTTP layer - validation, auth, delegation only.
- **Services** (`services/`): Business logic, external API wrappers, DB operations.
- **Models** (`models/`): Pure SQLAlchemy/SQLModel definitions.
- **Schemas** (`schemas/`): Pydantic DTOs for request/response contracts.
- **Agent** (`agent/`): LangGraph graph definition, tools, nodes.

### Dependency Injection
- Use FastAPI `Depends()` for database sessions, config, and service instances.
- Avoid global singletons; prefer request-scoped dependencies.

### Async/Await
- Default to `async def` for I/O-bound endpoints (DB, HTTP, WebSocket).
- CPU-bound work (embedding, STT, TTS) should run in thread pool via `run_in_executor()`.

---

## 3. Database & Migrations

- **ORM:** SQLModel (built on SQLAlchemy 2.0) for type-safe models.
- **Migrations:** `alembic` for schema versioning.
- **Connection Pooling:** Configure SQLAlchemy pool size for production (`pool_size=10, max_overflow=20`).
- **Naming Convention:** Explicit FK and index naming via `MetaData(naming_convention=...)`.

---

## 4. Error Handling & Logging

### Error Responses
- Standardized error envelope:
  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }
  ```
- HTTP status mapping: 400 (validation), 401 (auth), 404 (not found), 422 (unprocessable), 500 (server).

### Logging
- Structured JSON logging via `python-json-logger`.
- Log levels: `DEBUG` (dev), `INFO` (prod requests), `WARNING` (recoverable), `ERROR` (failures).
- Include correlation ID (`request_id`) in all logs for traceability.

---

## 5. Security

- **CORS:** Restrict `allow_origins` to known frontend domains in production.
- **Secrets:** Never commit `.env`; use `.env.example` template. Load via `pydantic-settings`.
- **Input Validation:** Pydantic models on all request bodies; sanitize file uploads (type, size limits).
- **Rate Limiting:** Apply `slowapi` or similar on public endpoints (chat, STT, TTS).

---

## 6. Testing Standards

- **Unit Tests:** Isolated, fast, mock external deps (`pytest-mock`, `respx` for HTTP).
- **Integration Tests:** Use testcontainers or dedicated test DB; run in CI.
- **Coverage Target:** ≥ 80% line coverage on `app/services/` and `app/agent/`.
- **Test Naming:** `test_<function>_<scenario>_<expected>` (e.g., `test_retrieve_docs_empty_query_returns_empty`).

---

## 7. Git & CI/CD

### Branching
- `main`: Production-ready, tagged releases.
- `develop`: Integration branch for features.
- Feature branches: `feat/<short-description>`; bugfix: `fix/<short-description>`.

### Commit Messages (Conventional Commits)
```
feat: add voice websocket endpoint
fix: handle empty transcript in STT
docs: update architecture diagram
refactor: extract rag service from router
test: add integration test for chat flow
```

### Pre-commit Hooks
- Enforced via Husky + lint-staged:
  - `ruff check --fix` / `ruff format`
  - `oxlint --fix`
  - `prettier --write`
  - `mypy` / `tsc --noEmit`

---

## 8. Performance & Observability

- **Profiling:** `py-spy` for backend; React DevTools Profiler for frontend.
- **Metrics:** Prometheus `/metrics` endpoint (optional) for request latency, error rates, queue depths.
- **Tracing:** OpenTelemetry instrumentation for distributed tracing (optional for v1).

---

## 9. Accessibility (Frontend)

- Semantic HTML5 (`<main>`, `<section>`, `<button>`, `<dialog>`).
- ARIA labels on icon-only buttons; `role="status"` for live regions.
- Focus management: trap focus in modals; visible focus outlines.
- Color contrast: WCAG AA minimum (4.5:1 text, 3:1 UI).
- Keyboard navigation for all interactive elements.

---

## 10. Documentation as Code

- Keep architecture diagrams as Mermaid in Markdown (`docs/architecture.md`).
- Update docs in same PR as code changes.
- API docs auto-generated from FastAPI; schema docs from Pydantic/TypeScript.
