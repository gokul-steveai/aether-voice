# Next-Gen Frontend UI & Voice Experience Plan

> **Status:** Implemented (shadcn/ui + Radix UI, Tailwind v4, Modular Components, Live Voice, Citations, RBAC & Widget)
> **Scope:** `frontend/src/` (Full Web App + Shared UI Primitives)

---

## 1. Visual Language & Design System

- **Component System (`components/ui/`):** Built on **shadcn/ui** (`class-variance-authority`, `@radix-ui/react-dialog`, `@radix-ui/react-slot`, `clsx`, `tailwind-merge`) with `@/*` path aliases configured in `components.json`, `tsconfig.app.json`, and `vite.config.ts`.
  - Primitives: `Button`, `Input`, `Textarea`, `Card`, `Badge`, `Dialog`, `AlertBanner`.
- **Styling & Icons:** Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react` icons, `motion/react` (`MotionConfig` + `AnimatePresence`), `react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex`, and `zustand` state management.
- **Theme Engine (`styles/globals.css`):** Semantic shadcn tokens (`--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--border`, `--ring`) mapped via `@theme inline` for **Obsidian Dark** and **Crisp Light** modes, paired with `Plus Jakarta Sans` + `JetBrains Mono`.
- **Spatial Atmosphere:** Layered radial indigo/cyan lighting with subtle dot-matrix spatial grid (`24px` pitch) and blurred translucent header/composer capsules.

---

## 2. Core UI Capabilities

### 2.1 Harmonic Voice Orb & Immersive Voice Stage
- **Harmonic Canvas Orb (`components/voice/VoiceOrb.tsx`):** Multi-layered 60fps `<canvas>` acoustic orb driven by Web Audio API `AnalyserNode` levels across `idle`, `listening`, `thinking`, and `speaking`.
- **Immersive Voice Mode (`components/voice/VoiceStageOverlay.tsx`):** Full-focus overlay with `210px` orb, `VoiceStatusBadge`, live speech-recognition captions, pause/resume mic controls, and instant send.
- **Live Composer Waveform (`components/voice/VoiceWaveform.tsx`):** Reusable 5-bar frequency strip inside `InputComposer.tsx`.

### 2.2 Rich Chat, Session History & Citations
- **Markdown & Code Blocks (`MarkdownContent.tsx`):** `react-markdown` + `remark-gfm` with copyable code blocks and safe external links.
- **Interactive URL Citations (`CitationList.tsx`):** Renders domain-highlighted citation cards from `ChatResponse.citations`.
- **Per-Message Speech Playback (`MessageBubble.tsx`):** Hover/focus **Copy** and **Speak** buttons (`speechSynthesis`), plus global `Voice On/Off` toggle in `ChatHeader.tsx`.
- **Persistent Session Loading:** Clicking any session in `Sidebar.tsx` fetches history via `GET /api/chat/sessions/{session_id}/messages`.

### 2.3 Role-Gated Admin Console (`components/admin/`)
- Lazy-loaded (`React.lazy`) as a separate bundle chunk (`KnowledgeBasePanel-*.js`) and protected by `<RequireRole role="admin">` (`guards/RequireRole.tsx`):
  - `AdminLoginDialog.tsx`: Accessible Radix UI dialog for admin sign-in (`POST /api/auth/login`).
  - `KnowledgeBasePanel.tsx`: Drag-and-drop file upload, URL ingestion (`POST /api/rag/ingest-url`), and vector search tester.
- Admin navigation and code chunks are completely inaccessible to `guest`/`user` roles and excluded from `widget.js`.

---

## 3. Modular Component Tree

```text
frontend/src/
├── App.tsx                             # Slim root layout (~95 lines)
├── main.tsx                            # Standalone web app entry
├── widget.tsx                          # Shadow DOM embed widget entry
├── components/
│   ├── ui/                             # shadcn/ui primitives (button, input, textarea, card, badge, dialog, alert-banner)
│   ├── layout/Sidebar.tsx              # Collapsible session & auth sidebar
│   ├── chat/
│   │   ├── ChatHeader.tsx
│   │   ├── ChatEmptyStage.tsx
│   │   ├── ChatView.tsx
│   │   ├── MessageBubble.tsx
│   │   ├── MarkdownContent.tsx
│   │   ├── CitationList.tsx
│   │   └── InputComposer.tsx
│   ├── voice/
│   │   ├── VoiceOrb.tsx
│   │   ├── VoiceWaveform.tsx
│   │   ├── VoiceStatusBadge.tsx
│   │   └── VoiceStageOverlay.tsx
│   ├── admin/
│   │   ├── AdminLoginDialog.tsx
│   │   └── KnowledgeBasePanel.tsx      # Lazy-loaded; excluded from widget.js
│   └── widget/WidgetRoot.tsx
├── guards/RequireRole.tsx
├── hooks/useVoiceInput.ts
├── lib/utils.ts
├── services/apiClient.ts
├── store/
│   ├── authStore.ts
│   └── chatStore.ts
├── styles/globals.css
└── types/api.ts
```
