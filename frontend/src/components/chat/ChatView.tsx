import { RotateCcw } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { cn } from '@/lib/utils';
import { useChatStore } from '@/store/chatStore';

import { ChatEmptyStage } from './ChatEmptyStage';
import { MessageBubble } from './MessageBubble';

const TOOL_STATUS_LABELS: Record<string, string> = {
  rag_search_tool: 'Searching Knowledge Base…',
  calculator_tool: 'Running calculation…',
  current_time_tool: 'Checking current time…',
};

interface ChatViewProps {
  compact?: boolean;
  onOpenVoiceMode?: () => void;
}

export function ChatView({ compact = false, onOpenVoiceMode }: ChatViewProps) {
  const messages = useChatStore(s => s.messages);
  const isSending = useChatStore(s => s.isSending);
  const isLoadingHistory = useChatStore(s => s.isLoadingHistory);
  const activeTool = useChatStore(s => s.activeTool);
  const voiceState = useChatStore(s => s.voiceState);
  const audioLevel = useChatStore(s => s.audioLevel);
  const error = useChatStore(s => s.error);
  const lastFailedPrompt = useChatStore(s => s.lastFailedPrompt);
  const clearError = useChatStore(s => s.clearError);
  const retryLastMessage = useChatStore(s => s.retryLastMessage);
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
      <div className="mx-auto flex w-full min-w-0 max-w-[var(--chat-max-width)] flex-1 flex-col">
        {error && (
          <div className="mb-4 flex items-center gap-2">
            <AlertBanner
              message={error}
              onDismiss={clearError}
              className="flex-1"
            />
            {lastFailedPrompt && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void retryLastMessage()}
              >
                <RotateCcw size={13} />
                <span>Retry</span>
              </Button>
            )}
          </div>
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
          <div
            role="log"
            aria-live="polite"
            aria-label="Conversation"
            className="flex flex-col"
          >
            {messages
              .filter(msg => msg.role === 'user' || msg.content.length > 0)
              .map(msg => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
          </div>
        )}

        {isSending &&
          (activeTool ||
            messages[messages.length - 1]?.content.length === 0) && (
            <div
              role="status"
              className="inline-flex items-center gap-2.5 px-1 pb-3 text-[13px] text-muted-foreground"
            >
              <VoiceOrb state="thinking" size={28} />
              <span>
                {activeTool
                  ? (TOOL_STATUS_LABELS[activeTool] ?? `Running ${activeTool}…`)
                  : 'Synthesizing response…'}
              </span>
            </div>
          )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
