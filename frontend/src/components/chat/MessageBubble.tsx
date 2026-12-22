import { Check, Copy, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useChatStore } from '@/store/chatStore';
import type { ChatMessageItem } from '@/types/api';

import { CitationList } from './CitationList';
import { MarkdownContent } from './MarkdownContent';

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function MessageBubble({ message }: { message: ChatMessageItem }) {
  const speakMessage = useChatStore(s => s.speakMessage);
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = () => {
    void navigator.clipboard?.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'group mb-5 flex w-full min-w-0 flex-col',
        isUser ? 'items-end' : 'items-start'
      )}
    >
      <div
        className={cn(
          'min-w-0 max-w-[min(72ch,90%)] rounded-2xl px-4 py-3 text-[14.5px] leading-relaxed break-words',
          isUser
            ? 'rounded-br-sm bg-primary-hover text-primary-foreground shadow-lg shadow-[color:var(--button-primary-shadow)]'
            : 'rounded-bl-sm border border-border bg-card text-card-foreground shadow-md backdrop-blur-md'
        )}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap">{message.content}</div>
        ) : (
          <MarkdownContent content={message.content} />
        )}

        {!isUser && message.citations && message.citations.length > 0 && (
          <CitationList citations={message.citations} />
        )}
      </div>

      <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground tabular-nums">
        <span>{formatTime(message.timestamp)}</span>
        {!isUser && (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              aria-label="Copy response"
              className="h-6 px-1.5 text-[11.5px] opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void speakMessage(message.content)}
              aria-label="Read aloud"
              className="h-6 px-1.5 text-[11.5px] opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
            >
              <Volume2 size={12} />
              <span>Speak</span>
            </Button>
          </>
        )}
      </div>
    </motion.div>
  );
}
