# Project Plan: Voice-Enabled Agentic RAG Chatbot (Free Stack)

Based on the conversation transcript in `@docs/Build Free Agentic RAG Chatbot.txt`, this document outlines the comprehensive phased implementation plan for building a production-ready, zero-cost Voice-Enabled Agentic RAG Chatbot using local open-source models and free-tier cloud LLM APIs.

---

## Architecture Overview

```
+---------------------------------------------------------------------------------+
|                                    FRONTEND                                     |
|                                React + Vite + TS                                |
|   - Web Audio API (Microphone Capture & Playback)                               |
|   - Chat UI (Text & Voice stream display)                                       |
+-----------------------------------------+---------------------------------------+
                                          | WebSocket / REST API
                                          v
+---------------------------------------------------------------------------------+
|                                    BACKEND                                      |
|                                FastAPI (Python)                                 |
+-----------------------------------------+---------------------------------------+
        |                                 |                                 |
        v                                 v                                 v
+---------------+                 +---------------+                 +---------------+
|  STT & TTS    |                 | Agentic RAG   |                 | Memory & DB   |
|  - Faster-    |                 | - LangGraph   |                 | - SQLite      |
|    Whisper    |                 | - Groq/Gemini |                 | - ChromaDB/   |
|  - Kokoro/    |                 |   API         |                 |   FAISS       |
|    Piper      |                 | - Tools/APIs  |                 |               |
+---------------+                 +---------------+                 +---------------+
```

---

## Phased Implementation Plan

### Phase 1: Foundation & Backend Core Setup
*Goal: Establish the Python FastAPI backend, database models, configuration management, and health checks.*

1. **Project Scaffolding & Environment**
   - Setup virtual environment (`backend/.venv`) and dependency management (`requirements.txt`).
   - Configure environment variables (`.env` for API keys: Groq, Gemini, OpenRouter).
2. **FastAPI Application Core**
   - Initialize FastAPI app (`backend/main.py`), CORS middleware, logging, and error handling.
   - Setup `/health` endpoint and routers structure (`/api/chat`, `/api/speech`, `/api/rag`, `/api/ws`).
3. **Database & Memory Persistence**
   - Implement SQLite or PostgreSQL connection using SQLAlchemy / SQLModel.
   - Define schema for users, chat sessions, and conversation messages.

### Phase 2: Knowledge Base & RAG Pipeline
*Goal: Build document ingestion, text chunking, embedding generation, and vector retrieval.*

1. **Document Processing**
   - Implement parsers for PDF (`PyMuPDF`), Word (`python-docx`), and text files.
   - Build chunking strategy with overlap for context preservation.
2. **Embeddings & Vector Store**
   - Integrate Sentence Transformers (`all-MiniLM-L6-v2` or similar) for local free embeddings.
   - Set up Vector Database (`ChromaDB` or `FAISS`) for persistent vector storage and similarity search.
3. **Retrieval Tool**
   - Create retriever tool wrapper for the agent to query the vector store.

### Phase 3: Agentic Orchestration & LLM Integration
*Goal: Configure LangGraph agent workflow with tool-calling capabilities using free-tier LLM APIs.*

1. **LLM Provider Setup**
   - Integrate Groq API (or Google Gemini API / OpenRouter) with OpenAI-compatible client.
   - Implement fallback and rate-limit handling.
2. **LangGraph Agent Definition**
   - Define state schema (`MessagesState`, context, retrieved docs).
   - Implement agent nodes:
     - **Planner/Router**: Decides whether to use RAG, execute tools, or answer directly.
     - **Retriever Node**: Queries ChromaDB for document context.
     - **Tool Execution Node**: Executes custom tools (e.g., web search, calculators, custom APIs).
     - **Generator Node**: Synthesizes final response using LLM.
3. **Memory Integration**
   - Load past conversation history from SQLite into LangGraph state.

### Phase 4: Voice Pipeline (STT & TTS)
*Goal: Implement local Speech-to-Text and Text-to-Speech services for natural voice conversation.*

1. **Speech-to-Text (STT)**
   - Integrate `faster-whisper` for high-performance local audio transcription.
   - Create FastAPI endpoint `/api/stt` accepting audio blobs and returning transcript text.
2. **Text-to-Speech (TTS)**
   - Integrate Kokoro or Piper TTS for low-latency natural speech generation.
   - Create FastAPI endpoint `/api/tts` accepting text and returning synthesized audio stream.
3. **Real-Time WebSocket Communication**
   - Implement WebSocket endpoint (`/api/ws/voice`) for bidirectional audio streaming, streaming STT, LLM generation, and streaming TTS audio response.

### Phase 5: Frontend Interface (React + Vite + TypeScript)
*Goal: Build a responsive, accessible, and modern web UI supporting both text and voice chat.*

1. **Frontend Setup**
   - Initialize Vite + React + TypeScript + Tailwind CSS structure.
   - Set up routing and state management (Zustand or React Context).
2. **Chat Interface**
   - Build chat message history view with markdown rendering and streaming response support.
   - Implement text input composer alongside quick actions.
3. **Audio & Voice Integration**
   - Use browser Web Audio API (`MediaRecorder`, `AudioContext`) to capture microphone input.
   - Implement voice state indicators (Listening, Processing, Speaking).
   - Handle audio playback of TTS responses.
4. **Dashboard & Document Management**
   - Add file upload modal for RAG document ingestion.
   - Add agent tool status monitor.

### Phase 6: Testing, Documentation, & Deployment
*Goal: Ensure robustness, document setup instructions, and establish deployment strategy.*

1. **Testing & Validation**
   - Unit tests for backend services (RAG retrieval, agent nodes, database).
   - End-to-end integration testing of voice loop and text chat.
2. **Documentation**
   - Complete `README.md` with step-by-step installation, environment setup, and running instructions.
3. **Deployment Strategy**
   - Document local deployment (`uvicorn` + `npm run dev`).
   - Provide Docker Compose configuration for containerized deployment (backend + frontend + vector DB).
