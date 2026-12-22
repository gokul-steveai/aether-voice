import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';

import { AdminLoginDialog } from '@/components/admin/AdminLoginDialog';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { ChatView } from '@/components/chat/ChatView';
import { InputComposer } from '@/components/chat/InputComposer';
import { Sidebar } from '@/components/layout/Sidebar';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { VoiceStageOverlay } from '@/components/voice/VoiceStageOverlay';
import { RequireRole } from '@/guards/RequireRole';
import { readStorage, writeStorage } from '@/lib/storage';
import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';
import type { ThemeMode } from '@/types/api';

const THEME_STORAGE_KEY = 'voice_agent_theme';

function getInitialTheme(): ThemeMode {
  const stored = readStorage(THEME_STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia?.('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark';
}

const KnowledgeBasePanel = lazy(
  () => import('@/components/admin/KnowledgeBasePanel')
);

export default function App() {
  const principal = useAuthStore(s => s.principal);
  const hydrate = useAuthStore(s => s.hydrate);
  const logout = useAuthStore(s => s.logout);
  const isAdmin = principal?.role === 'admin';

  const sessions = useChatStore(s => s.sessions);
  const activeSessionId = useChatStore(s => s.activeSessionId);
  const voiceState = useChatStore(s => s.voiceState);
  const autoSpeak = useChatStore(s => s.autoSpeak);
  const setAutoSpeak = useChatStore(s => s.setAutoSpeak);
  const loadSessions = useChatStore(s => s.loadSessions);
  const resetChat = useChatStore(s => s.resetChat);
  const selectSession = useChatStore(s => s.selectSession);
  const renameSession = useChatStore(s => s.renameSession);
  const deleteSession = useChatStore(s => s.deleteSession);

  const [activeTab, setActiveTab] = useState<'chat' | 'admin'>('chat');
  const [loginOpen, setLoginOpen] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

  const effectiveTab = isAdmin ? activeTab : 'chat';
  const principalKey = principal ? `${principal.role}:${principal.id}` : 'anon';
  const activeSessionTitle = activeSessionId
    ? (sessions.find(
        s => String(s.id) === activeSessionId || s.title === activeSessionId
      )?.title ?? activeSessionId)
    : 'New Conversation';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    writeStorage(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    void hydrate();
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'voice_agent_auth_token') return;
      if (!e.newValue) {
        logout();
      } else {
        useAuthStore.setState({ token: e.newValue });
        void hydrate();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [hydrate, logout]);

  useEffect(() => {
    resetChat();
    void loadSessions();
  }, [principalKey, resetChat, loadSessions]);

  const handleSelectSession = (sessionId: string | null) => {
    void selectSession(sessionId);
    setActiveTab('chat');
    setSidebarOpen(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid h-dvh grid-cols-1 overflow-hidden bg-background text-foreground md:grid-cols-[280px_1fr]">
        <Sidebar
          open={sidebarOpen}
          theme={theme}
          principal={principal}
          sessions={sessions}
          activeSessionId={activeSessionId}
          activeTab={effectiveTab}
          onClose={() => setSidebarOpen(false)}
          onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
          onSelectSession={handleSelectSession}
          onRenameSession={(id, title) => void renameSession(id, title)}
          onDeleteSession={id => void deleteSession(id)}
          onToggleAdminTab={() => {
            setActiveTab(t => (t === 'admin' ? 'chat' : 'admin'));
            setSidebarOpen(false);
          }}
          onOpenLogin={() => setLoginOpen(true)}
          onLogout={logout}
        />

        <main className="spatial-stage relative flex min-h-0 min-w-0 flex-col">
          <ChatHeader
            title={
              effectiveTab === 'admin'
                ? 'Knowledge Base Console'
                : activeSessionTitle
            }
            voiceState={voiceState}
            autoSpeak={autoSpeak}
            onOpenSidebar={() => setSidebarOpen(true)}
            onOpenVoiceMode={() => setVoiceModeOpen(true)}
            onToggleAutoSpeak={() => setAutoSpeak(!autoSpeak)}
          />

          {effectiveTab === 'admin' ? (
            <RequireRole role="admin">
              <ErrorBoundary fallbackTitle="Failed to load Knowledge Base Console">
                <Suspense
                  fallback={
                    <div className="p-6 text-sm text-muted-foreground">
                      Loading Knowledge Base Console…
                    </div>
                  }
                >
                  <KnowledgeBasePanel />
                </Suspense>
              </ErrorBoundary>
            </RequireRole>
          ) : (
            <>
              <ChatView onOpenVoiceMode={() => setVoiceModeOpen(true)} />
              <InputComposer />
            </>
          )}
        </main>

        <AdminLoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
        <VoiceStageOverlay
          open={voiceModeOpen}
          onClose={() => setVoiceModeOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
