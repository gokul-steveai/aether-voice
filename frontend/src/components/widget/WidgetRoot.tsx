import { Volume2, VolumeX, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

import appIcon from '@/assets/app-icon.png';
import { ChatView } from '@/components/chat/ChatView';
import { InputComposer } from '@/components/chat/InputComposer';
import { Button } from '@/components/ui/button';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';
import type { ThemeMode } from '@/types/api';

export interface WidgetConfig {
  apiBaseUrl: string;
  siteKey: string;
  theme: ThemeMode;
  position: 'bottom-right' | 'bottom-left';
  title: string;
}

export function WidgetRoot({ config }: { config: WidgetConfig }) {
  const configure = useAuthStore(s => s.configure);
  const initWidgetSession = useAuthStore(s => s.initWidgetSession);
  const voiceState = useChatStore(s => s.voiceState);
  const audioLevel = useChatStore(s => s.audioLevel);
  const autoSpeak = useChatStore(s => s.autoSpeak);
  const setAutoSpeak = useChatStore(s => s.setAutoSpeak);

  const [isOpen, setIsOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(config.theme);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    configure({ apiBaseUrl: config.apiBaseUrl, persistToken: false });
    void initWidgetSession(config.siteKey).catch(err => {
      if (import.meta.env.DEV) {
        console.warn('Widget token handshake failed, using fallback:', err);
      }
    });
  }, [config.apiBaseUrl, config.siteKey, configure, initWidgetSession]);

  useEffect(() => {
    if (isOpen) {
      closeBtnRef.current?.focus();
    } else if (wasOpenRef.current) {
      launcherRef.current?.focus();
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    const onOpen = () => setIsOpen(true);
    const onClose = () => setIsOpen(false);
    const onToggle = () => setIsOpen(prev => !prev);
    const onTheme = (e: Event) => {
      const detail = (e as CustomEvent<ThemeMode>).detail;
      if (detail === 'dark' || detail === 'light') setTheme(detail);
    };

    window.addEventListener('voice-agent-widget:open', onOpen);
    window.addEventListener('voice-agent-widget:close', onClose);
    window.addEventListener('voice-agent-widget:toggle', onToggle);
    window.addEventListener('voice-agent-widget:theme', onTheme);
    return () => {
      window.removeEventListener('voice-agent-widget:open', onOpen);
      window.removeEventListener('voice-agent-widget:close', onClose);
      window.removeEventListener('voice-agent-widget:toggle', onToggle);
      window.removeEventListener('voice-agent-widget:theme', onTheme);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const isLeft = config.position === 'bottom-left';

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-theme={theme}
        className={cn(
          'fixed bottom-5 z-[2147483000] text-foreground',
          isLeft ? 'left-5' : 'right-5'
        )}
        style={{
          fontFamily:
            "'Plus Jakarta Sans', Inter, system-ui, -apple-system, sans-serif",
        }}
      >
        <AnimatePresence>
          {isOpen && (
            <motion.div
              role="dialog"
              aria-label={config.title}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="spatial-stage mb-3.5 flex h-[min(600px,calc(100dvh-104px))] w-[min(400px,calc(100vw-24px))] flex-col overflow-hidden rounded-[20px] border border-input shadow-2xl"
            >
              <header className="flex h-13.5 shrink-0 items-center justify-between border-b border-border bg-card px-3.5 backdrop-blur-md">
                <div className="flex items-center gap-2.5">
                  <VoiceOrb
                    state={voiceState}
                    size={32}
                    audioLevel={audioLevel}
                  />
                  <div>
                    <div className="text-sm font-semibold">{config.title}</div>
                    <div className="text-[11px] text-muted-foreground capitalize">
                      AI Assistant · {voiceState}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant={autoSpeak ? 'default' : 'secondary'}
                    size="icon"
                    onClick={() => setAutoSpeak(!autoSpeak)}
                    aria-label="Toggle voice replies"
                    title="Toggle voice replies"
                    className="h-8 w-8 rounded-lg"
                  >
                    {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  </Button>
                  <Button
                    ref={closeBtnRef}
                    variant="secondary"
                    size="icon"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close chat widget"
                    className="h-8 w-8 rounded-lg"
                  >
                    <X size={16} />
                  </Button>
                </div>
              </header>

              <ErrorBoundary fallbackTitle="Widget encountered an error">
                <ChatView compact />
                <InputComposer />
              </ErrorBoundary>
            </motion.div>
          )}
        </AnimatePresence>

        <div className={cn('flex', isLeft ? 'justify-start' : 'justify-end')}>
          <Button
            ref={launcherRef}
            onClick={() => setIsOpen(prev => !prev)}
            aria-label="Toggle AI Assistant"
            aria-expanded={isOpen}
            className="h-14 w-14 overflow-hidden rounded-full border border-white/20 p-0 shadow-xl shadow-indigo-500/45 hover:-translate-y-0.5 hover:scale-105"
          >
            {isOpen ? (
              <X size={22} />
            ) : (
              <img
                src={appIcon}
                alt="Open Aether Voice"
                className="h-full w-full object-cover"
              />
            )}
          </Button>
        </div>
      </div>
    </MotionConfig>
  );
}
