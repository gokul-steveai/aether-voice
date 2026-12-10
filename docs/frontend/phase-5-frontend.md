# Phase 5: Frontend Interface (React + Vite + TypeScript)

## Objective
Build a responsive, accessible, and modern React web application supporting text and real-time voice chat with the backend.

---

## Technical Stack
- **Build Tool:** Vite 6+
- **Framework:** React 19 + TypeScript 5+
- **Styling:** Tailwind CSS v4 (utility-first, zero-runtime)
- **State Management:** Zustand (lightweight, hooks-based)
- **WebSocket:** Native `WebSocket` API
- **Audio:** Web Audio API (`MediaRecorder`, `AudioContext`, `AudioWorklet`)

---

## Detailed Step-by-Step Implementation Plan

### 1. Project Setup (`frontend/`)
```bash
npm create vite@latest frontend -- --template react-ts
cd frontend && npm install
npm install -D tailwindcss @tailwindcss/vite
npm install zustand lucide-react clsx tailwind-merge
```

### 2. Directory Structure
```
frontend/src/
├── main.tsx                 # App entry point
├── App.tsx                  # Root layout, providers
├── components/
│   ├── chat/
│   │   ├── ChatView.tsx     # Message list with streaming
│   │   ├── MessageBubble.tsx
│   │   ├── StreamingResponse.tsx
│   │   └── InputComposer.tsx
│   ├── voice/
│   │   ├── VoiceButton.tsx  # Microphone toggle with states
│   │   ├── AudioVisualizer.tsx
│   │   └── VoiceStatusIndicator.tsx
│   └── ui/
│       ├── Button.tsx
│       ├── Modal.tsx
│       └── Toast.tsx
├── hooks/
│   ├── useChat.ts           # Chat session & message management
│   ├── useVoice.ts          # WebSocket & audio capture logic
│   └── useAudioRecorder.ts  # MediaRecorder wrapper
├── services/
│   ├── api.ts               # REST API helpers (Axios/fetch)
│   └── websocket.ts         # WebSocket connection manager
├── store/
│   └── chatStore.ts         # Zustand store for messages, sessions, UI state
├── types/
│   └── index.ts             # Shared TypeScript interfaces
└── styles/
    └── globals.css          # Tailwind imports
```

### 3. Voice Integration Hook (`useVoice.ts`)
- Request microphone permission via `navigator.mediaDevices.getUserMedia({ audio: true })`.
- Create `MediaRecorder` with `audio/webm;codecs=opus` mime type.
- Connect to WebSocket (`ws://localhost:8000/api/ws/voice`).
- Send audio chunks via WebSocket on `dataavailable`.
- Handle incoming messages: transcript, response chunks, audio playback.

### 4. Audio Playback
- Use `AudioContext` to decode incoming base64/ArrayBuffer audio and play via `AudioBufferSourceNode`.
- For streaming TTS: queue audio chunks in buffer and play sequentially.

### 5. Chat UI Features
- Markdown rendering for messages (`react-markdown` + `rehype-raw`).
- Streaming response: progressive text display with typing cursor animation.
- Session sidebar with history, new chat, delete session.

### 6. Document Upload Modal
- Drag-and-drop file upload to `POST /api/rag/upload`.
- Progress indicator and success toast.

---

## Verification & Testing
- Run `npm run dev` and verify HMR.
- Open browser, grant mic permission, test voice conversation end-to-end.
- Test text chat with streaming responses.
- Verify document upload triggers RAG indexing.
