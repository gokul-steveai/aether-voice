# Website Embeddable Chatbot Widget Plan (`widget.js`)

> **Status:** Implemented (`src/widget.tsx` + `vite build --mode widget`)
> **Scope:** `frontend/src/widget.tsx`, `frontend/src/components/widget/`, `frontend/vite.config.ts`

---

## 1. Objective

Provide a drop-in, zero-conflict chatbot widget that any external website can embed with a single `<script>` tag, strictly scoped to **`guest` / `user` chat & voice capabilities** with zero admin UI or bundles shipped.

---

## 2. Host Integration Snippet

```html
<script
  src="https://your-domain.com/widget.js"
  data-api-base="https://api.your-domain.com"
  data-site-key="pub_site_abc123"
  data-theme="dark"
  data-position="bottom-right"
  data-title="AI Assistant"
  async
></script>
```

### Host JavaScript Bridge (`window.VoiceAgentWidget`)
- `open()`, `close()`, `toggle()`
- `setTheme("dark" | "light")`
- `setContext(metadata)` (passes page URL/title to the chat session)

---

## 3. Style & Security Isolation

1. **Primary Mode — Shadow DOM (`<voice-agent-widget>`):**
   - Attaches an encapsulated `shadowRoot` (`mode: "open"`) and injects scoped widget CSS so host website styles cannot break the widget and widget styles never leak onto the host page.
2. **Fallback Mode — Sandboxed `<iframe>`:**
   - Optional `data-mode="iframe"` for host sites with strict Content Security Policies (`CSP`).
3. **Zero Admin Bundle Exposure:**
   - Configured as a separate Vite library entrypoint (`src/widget.tsx`) that only imports `ChatView`, `VoiceOrb`, `useChat`, `useVoice`, and `ui/` primitives.
   - `components/admin/` and admin routes are completely excluded from `widget.js`.
4. **Scoped Guest Auth:**
   - On initialization, the widget exchanges `data-site-key` at `POST /api/auth/widget-token` (verified against `Origin`) for a short-lived, rate-limited `guest` token.

---

## 4. Widget UX & Responsive Behavior

- **Launcher FAB:** Floating circular button with subtle pulse & unread indicator.
- **Drawer / Popover:** Morphs smoothly into a `380×560px` floating panel on desktop and a full-width bottom sheet on mobile (`< 640px`).
- **Capabilities:** Starter prompt chips, text composer, push-to-talk voice toggle with mini `VoiceOrb`, and clickable URL citation cards.
