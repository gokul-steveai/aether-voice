# Backend RBAC & Auth Plan

> **Status:** Implemented (Phase 1 Complete)
> **Scope:** `backend/app/`

---

## 1. Security Principle

Hiding admin buttons in the frontend is **UX only**. Every privileged operation (document upload, URL ingestion, KB management, RAG debug search, voice studio config) must be enforced on the FastAPI backend.

---

## 2. Role & Capability Matrix

| Capability / Endpoint | `guest` (Embed Widget) | `user` (Authenticated Chat) | `admin` (Operator Console) |
|---|---|---|---|
| `GET /health` | Public | Public | Public |
| `POST /api/auth/login` | Public | Public | Public |
| `POST /api/auth/widget-token` | Public (Origin + `site_key`) | — | — |
| `POST /api/chat` | Allowed (rate-limited) | Allowed | Allowed |
| `GET /api/chat/sessions` | Scoped to caller | Scoped to caller | Allowed |
| `POST /api/speech/stt`, `POST /api/speech/tts`, `WS /api/ws/voice` | Allowed (rate-limited) | Allowed | Allowed |
| `POST /api/rag/upload` | **403 Forbidden** | **403 Forbidden** | Allowed |
| `POST /api/rag/ingest-url` | **403 Forbidden** | **403 Forbidden** | Allowed |
| `GET /api/rag/search` | **403 Forbidden** | **403 Forbidden** | Allowed |
| `GET / DELETE /api/rag/documents*` (planned) | **403 Forbidden** | **403 Forbidden** | Allowed |

---

## 3. Architecture & Components

### 3.1 Security Core (`backend/app/core/security.py`)
- **JWT Token Utilities:** Short-lived HS256/EdDSA access tokens carrying `sub`, `role` (`guest | user | admin`), `scope`, and `exp`.
- **Password Hashing:** `pwdlib` / `argon2` or `bcrypt` for admin credentials.
- **FastAPI Dependencies:**
  - `get_current_principal`: Extracts & validates `Authorization: Bearer <token>` (or `HttpOnly` cookie), raising `401 Unauthorized` on invalid/expired tokens.
  - `require_role(*allowed_roles: Role)`: Dependency factory raising `403 Forbidden` (`AppError` with `code="FORBIDDEN"`) when `principal.role not in allowed_roles`.

### 3.2 Auth Router (`backend/app/routers/auth.py`)
- `POST /api/auth/login`: Authenticates admin/user credentials and issues an access token.
- `POST /api/auth/widget-token`: Validates `site_key` and `Origin` / `Referer` against `settings.WIDGET_ALLOWED_ORIGINS`, issuing a scoped `guest` token for embedded widgets.
- `GET /api/auth/me`: Returns current `{ id, role }` for frontend session hydration.

### 3.3 Agent-Level Guardrails (`backend/app/agent/tools.py`)
- The LangGraph agent only binds **read-only** tools (`rag_search_tool`, `calculator_tool`, `current_time_tool`).
- Document ingestion, URL indexing, and deletion tools are **never** exposed to the LLM toolset, preventing prompt-injection attacks from modifying the knowledge base.

### 3.4 Rate Limiting & Tenant Scoping
- Apply per-IP / per-session rate limiting on `/api/chat`, `/api/auth/widget-token`, and `/api/ws/voice`.
- Scope `ChatSession` queries by `owner_id` / `widget_session_id` so `guest` and `user` callers cannot read other users' chat histories.

---

## 4. Verification Checklist
- Unauthenticated request to `/api/rag/upload` or `/api/rag/ingest-url` → `401`.
- `guest` / `user` token calling `/api/rag/upload`, `/api/rag/ingest-url`, or `/api/rag/search` → `403`.
- `admin` token calling all RAG endpoints → `200`.
- Widget token issued only for allowlisted origins; disallowed origin → `403`.
