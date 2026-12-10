import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';

import { AdminLoginDialog } from '@/components/admin/AdminLoginDialog';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { ChatView } from '@/components/chat/ChatView';
import { InputComposer } from '@/components/chat/InputComposer';
import { Sidebar } from '@/components/layout/Sidebar';
import { VoiceStageOverlay } from '@/components/voice/VoiceStageOverlay';
import { RequireRole } from '@/guards/RequireRole';
import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';
import type { ThemeMode } from '@/types/api';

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
  const selectSession = useChatStore(s => s.selectSession);

  const [activeTab, setActiveTab] = useState<'chat' | 'admin'>('chat');
  const [loginOpen, setLoginOpen] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('dark');

  const effectiveTab = isAdmin ? activeTab : 'chat';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    void hydrate();
    void loadSessions();
  }, [hydrate, loadSessions]);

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
                : activeSessionId || 'New Conversation'
            }
            voiceState={voiceState}
            autoSpeak={autoSpeak}
            onOpenSidebar={() => setSidebarOpen(true)}
            onOpenVoiceMode={() => setVoiceModeOpen(true)}
            onToggleAutoSpeak={() => setAutoSpeak(!autoSpeak)}
          />

          {effectiveTab === 'admin' ? (
            <RequireRole role="admin">
              <Suspense
                fallback={
                  <div className="p-6 text-sm text-muted-foreground">
                    Loading Knowledge Base Console…
                  </div>
                }
              >
                <KnowledgeBasePanel />
              </Suspense>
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
