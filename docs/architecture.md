# System Architecture

This document describes the high-level architecture, data flows, and component interactions for the Voice-Enabled Agentic RAG Chatbot.

---

## High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend (Browser)"]
        UI[React UI] -->|Web Audio API| Mic[Microphone Capture]
        UI -->|WebSocket| WSClient[WS Connection]
        UI -->|REST| APIClient[REST API Client]
        WSClient -->|Audio Chunks / Text| BackendWS
        APIClient -->|HTTP/JSON| BackendREST
    end

    subgraph Server["Backend (FastAPI)"]
        BackendWS[WebSocket Router] --> VoiceOrchestrator[Voice Orchestrator]
        BackendREST[REST Routers] --> ChatRouter[/api/chat]
        BackendREST --> RAGRouter[/api/rag]
        BackendREST --> SpeechRouter[/api/speech]

        ChatRouter --> AgentGraph[LangGraph Agent]
        RAGRouter --> RAGService[RAG Service]
        SpeechRouter --> STTService[STT Service]
        SpeechRouter --> TTSService[TTS Service]

        VoiceOrchestrator --> STTService
        VoiceOrchestrator --> AgentGraph
        VoiceOrchestrator --> TTSService

        AgentGraph -->|Tool: RAG Search| RAGService
        AgentGraph -->|Tool: Calculator| CalculatorTool
        AgentGraph -->|LLM Call| LLMClient[Groq/Gemini Client]

        RAGService --> Embeddings[Sentence Transformers]
        RAGService --> VectorDB[(ChromaDB)]
        LLMClient -->|HTTPS| GroqAPI[Groq API]
        LLMClient -->|HTTPS| GeminiAPI[Gemini API]

        ChatRouter --> DB[(SQLite/PostgreSQL)]
        VoiceOrchestrator --> DB
    end

    classDef client fill:#e3f2fd,stroke:#1976d2,stroke-width:2px;
    classDef server fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px;
    classDef external fill:#fff3e0,stroke:#e65100,stroke-width:2px,stroke-dasharray: 5 5;
    classDef storage fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px;

    class UI,Mic,WSClient,APIClient client;
    class BackendWS,BackendREST,ChatRouter,RAGRouter,SpeechRouter,VoiceOrchestrator,AgentGraph,RAGService,STTService,TTSService,LLMClient,CalculatorTool server;
    class GroqAPI,GeminiAPI external;
    class VectorDB,DB,Embeddings storage;
```

---

## Component Responsibilities

### Frontend (React + Vite + TypeScript)

| Component | Responsibility |
|-----------|----------------|
| `ChatView` | Render message history, streaming assistant response, markdown |
| `InputComposer` | Text input, send button, voice toggle |
| `VoiceButton` | Microphone permission, recording state, WebSocket lifecycle |
| `AudioVisualizer` | Real-time microphone level / playback visualization |
| `useVoice` hook | WebSocket connection, MediaRecorder, audio chunk streaming |
| `useChat` hook | Session management, message state, REST API calls |
| `api.ts` | Typed fetch wrappers for `/api/chat`, `/api/rag`, `/api/speech` |

### Backend (FastAPI)

| Module | Responsibility |
|--------|----------------|
| `main.py` | App factory, CORS, lifespan (startup/shutdown), router inclusion |
| `config.py` | Pydantic Settings: API keys, model names, paths, feature flags |
| `database.py` | SQLAlchemy engine, session factory, `get_db` dependency |
| `models/chat.py` | `ChatSession`, `ChatMessage` SQLModel definitions |
| `schemas/chat.py` | Pydantic DTOs: `ChatRequest`, `ChatResponse`, `SessionCreate`, etc. |
| `routers/chat.py` | `POST /api/chat` - text chat with agent streaming |
| `routers/rag.py` | `POST /api/rag/upload`, `POST /api/rag/query` |
| `routers/speech.py` | `POST /api/stt`, `POST /api/tts` |
| `routers/websocket.py` | `WS /api/ws/voice` - real-time voice loop |
| `services/llm.py` | Groq/Gemini client with retry, fallback, token counting |
| `services/rag_service.py` | Document parsing, chunking, embedding, ChromaDB CRUD |
| `services/stt_service.py` | `faster-whisper` model loading, `transcribe()` method |
| `services/tts_service.py` | Kokoro/Piper model loading, `synthesize()` streaming |
| `agent/graph.py` | LangGraph `StateGraph` compilation, node definitions |
| `agent/tools.py` | Tool schemas & implementations (RAG search, calculator, time) |
| `agent/nodes.py` | Individual node functions: `router`, `retriever`, `agent`, `tools` |

---

## Data Flow Sequences

### 1. Text Chat Flow
```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Backend
    participant Agent
    participant RAG
    participant LLM
    participant DB

    User->>Frontend: Types message
    Frontend->>Backend: POST /api/chat {session_id, message}
    Backend->>DB: Load session history
    Backend->>Agent: Invoke graph(state={messages, session_id})
    Agent->>Router: Analyze intent
    alt Needs Knowledge
        Router->>Retriever: Search ChromaDB
        Retriever-->>Agent: Context chunks
    end
    Agent->>LLM: Generate response (with tools/context)
    LLM-->>Agent: Stream tokens / tool calls
    Agent->>Tools: Execute if needed
    Agent-->>Backend: Final response
    Backend->>DB: Save user + assistant messages
    Backend-->>Frontend: Stream / JSON response
    Frontend-->>User: Display response
```

### 2. Voice Chat Flow (WebSocket)
```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant WS
    participant STT
    participant Agent
    participant TTS
    participant AudioOut

    User->>Frontend: Clicks mic, speaks
    Frontend->>WS: Connect + audio chunks (base64)
    WS->>STT: Buffer → transcribe on silence/end
    STT-->>WS: Transcript text
    WS->>Agent: Invoke graph with transcript
    Agent-->>WS: Stream text tokens
    WS->>Frontend: {type: "response_chunk", text}
    WS->>TTS: Synthesize text → audio chunks
    TTS-->>WS: Audio bytes (base64)
    WS->>Frontend: {type: "audio_chunk", data}
    Frontend->>AudioOut: Decode & play via AudioContext
    AudioOut-->>User: Hears response
```

---

## State Management

### Backend Agent State (`AgentState`)
```python
class AgentState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]  # Full conversation
    retrieved_context: str  # RAG context for current turn
    session_id: str  # Persistence key
    user_intent: str  # Router classification
    tool_calls: list[ToolCall]  # Pending tool executions
```

### Frontend Store (`chatStore` - Zustand)
```typescript
interface ChatState {
  sessions: ChatSession[];
  currentSessionId: string | null;
  messages: ChatMessage[];
  isStreaming: boolean;
  voiceState: 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking';
  // Actions
  createSession: () => void;
  selectSession: (id: string) => void;
  addMessage: (msg: ChatMessage) => void;
  updateStreamingMessage: (text: string) => void;
  setVoiceState: (state: VoiceState) => void;
}
```

---

## Deployment Topology

### Local Development
```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Frontend   │────▶│  Backend    │────▶│  ChromaDB   │
│  (Vite)     │     │  (Uvicorn)  │     │  (Local)    │
│  :5173      │     │  :8000      │     │  :8001      │
└─────────────┘     └─────────────┘     └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   SQLite    │
                    │  (Local)    │
                    └─────────────┘
```

### Docker Compose (Production-Ready Local)
```
┌─────────────────────────────────────────────────────────┐
│                    Docker Network                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────┐  │
│  │ Frontend │  │ Backend  │  │ChromaDB  │  │ SQLite │  │
│  │ :5173    │──▶│ :8000    │──▶│ :8000    │  │ Volume │  │
│  └──────────┘  └──────────┘  └──────────┘  └────────┘  │
└─────────────────────────────────────────────────────────┘
```

### Cloud Deployment (Future)
- **Frontend:** Vercel / Cloudflare Pages / Netlify (static export)
- **Backend:** Fly.io / Railway / Render / Google Cloud Run (container)
- **Vector DB:** Pinecone (free tier) / Chroma Cloud / self-hosted
- **Database:** Neon / Supabase (PostgreSQL) / managed SQLite (Turso)

---

## Security Considerations

| Layer | Measures |
|-------|----------|
| **Transport** | HTTPS/WSS enforced in production; HSTS headers |
| **CORS** | Strict `allow_origins` list; credentials disabled unless needed |
| **Authentication** | JWT tokens (future); API key header for service-to-service |
| **Rate Limiting** | `slowapi` on `/api/chat`, `/api/stt`, `/api/tts` |
| **Input Validation** | Pydantic on all endpoints; file type/size limits on upload |
| **Secrets** | `.env` never committed; injected via platform secret manager |
| **Audio Privacy** | No persistent storage of raw audio; processed in-memory |

---

## Scalability Notes

| Component | Horizontal Scale Strategy |
|-----------|---------------------------|
| **FastAPI** | Stateless workers behind load balancer (Gunicorn + Uvicorn) |
| **ChromaDB** | Single writer; read replicas or migrate to Pinecone/Weaviate |
| **SQLite** | Migrate to PostgreSQL for multi-instance |
| **STT/TTS** | Offload to GPU workers via task queue (Celery/RQ) for high load |
| **WebSocket** | Sticky sessions or Redis pub/sub for multi-worker WS fan-out |

---

## Technology Decision Log (ADR Style)

| Decision | Rationale | Alternatives Considered |
|----------|-----------|-------------------------|
| **FastAPI over Flask/Django** | Native async, OpenAPI auto-gen, type-safe, performance | Flask (sync), Django (heavy) |
| **LangGraph over vanilla LangChain** | Explicit state graph, streaming, human-in-loop, persistence | LangChain LCEL (less control) |
| **Groq over local LLM** | Free tier, OpenAI-compatible, sub-second latency, no GPU needed | Ollama (needs GPU), HF Inference (slower) |
| **ChromaDB over FAISS** | Persistent, metadata filtering, HTTP server mode, easier ops | FAISS (file-based, no metadata filter) |
| **faster-whisper over openai-whisper** | 4x faster via CTranslate2, same accuracy, lower RAM | Original Whisper (slow), Whisper.cpp (C++ only) |
| **Kokoro over Piper** | Smaller model (82M), Apache 2.0, ONNX runtime, natural prosody | Piper (good, but larger), Coqui TTS (heavy) |
| **Tailwind CSS over CSS Modules/Styled** | Rapid UI dev, design consistency, zero runtime, tree-shaking | CSS Modules (verbose), Styled Components (runtime) |
| **Zustand over Redux/Context** | Minimal boilerplate, hooks-first, devtools, ~1KB | Redux (verbose), Context (re-renders) |
