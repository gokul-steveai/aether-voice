import { useEffect, useRef } from 'react';

import { AlertBanner } from '@/components/ui/alert-banner';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { cn } from '@/lib/utils';
import { useChatStore } from '@/store/chatStore';

import { ChatEmptyStage } from './ChatEmptyStage';
import { MessageBubble } from './MessageBubble';

interface ChatViewProps {
  compact?: boolean;
  onOpenVoiceMode?: () => void;
}

export function ChatView({ compact = false, onOpenVoiceMode }: ChatViewProps) {
  const messages = useChatStore(s => s.messages);
  const isSending = useChatStore(s => s.isSending);
  const isLoadingHistory = useChatStore(s => s.isLoadingHistory);
  const voiceState = useChatStore(s => s.voiceState);
  const audioLevel = useChatStore(s => s.audioLevel);
  const error = useChatStore(s => s.error);
  const clearError = useChatStore(s => s.clearError);
  const sendMessage = useChatStore(s => s.sendMessage);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  return (
    <div
      className={cn(
        'flex flex-1 flex-col overflow-x-hidden overflow-y-auto',
        compact ? 'px-3.5 pt-4 pb-2' : 'px-5 pt-7 pb-4'
      )}
    >
      <div className="mx-auto flex w-full min-w-0 max-w-[820px] flex-1 flex-col">
        {error && (
          <AlertBanner
            message={error}
            onDismiss={clearError}
            className="mb-4"
          />
        )}

        {isLoadingHistory ? (
          <div className="grid gap-3.5 pt-3">
            <div className="h-3.5 w-3/5 animate-pulse rounded-md bg-secondary" />
            <div className="h-3.5 w-4/5 animate-pulse rounded-md bg-secondary" />
            <div className="h-3.5 w-2/5 animate-pulse rounded-md bg-secondary" />
          </div>
        ) : messages.length === 0 ? (
          <ChatEmptyStage
            compact={compact}
            voiceState={voiceState}
            audioLevel={audioLevel}
            onSelectPrompt={prompt => void sendMessage(prompt)}
            onOpenVoiceMode={onOpenVoiceMode}
          />
        ) : (
          messages.map(msg => <MessageBubble key={msg.id} message={msg} />)
        )}

        {isSending && (
          <div className="inline-flex items-center gap-2.5 px-1 pb-3 text-[13px] text-muted-foreground">
            <VoiceOrb state="thinking" size={28} />
            <span>Synthesizing response…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
