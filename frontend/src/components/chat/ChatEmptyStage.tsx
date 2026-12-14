import { Link2, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { cn } from '@/lib/utils';
import type { VoiceState } from '@/types/api';

const LAUNCHPAD_CARDS = [
  {
    label: 'Knowledge Search',
    prompt: 'Summarize the key points from the indexed documents',
    icon: 'sparkles' as const,
  },
  {
    label: 'URL Citations',
    prompt: 'What information was retrieved from web URLs?',
    icon: 'link' as const,
  },
  {
    label: 'Live Reasoning',
    prompt: 'Calculate (125 * 8) / 4 and tell me the current UTC time',
    icon: 'sparkles' as const,
  },
];

interface ChatEmptyStageProps {
  compact?: boolean;
  voiceState: VoiceState;
  audioLevel: number;
  onSelectPrompt: (prompt: string) => void;
  onOpenVoiceMode?: () => void;
}

export function ChatEmptyStage({
  compact = false,
  voiceState,
  audioLevel,
  onSelectPrompt,
  onOpenVoiceMode,
}: ChatEmptyStageProps) {
  return (
    <div
      className={cn(
        'm-auto flex w-full max-w-[660px] flex-col items-center text-center',
        compact ? 'px-1 py-2' : 'px-2 py-5'
      )}
    >
      <button
        type="button"
        onClick={onOpenVoiceMode}
        title={onOpenVoiceMode ? 'Open Voice Mode' : 'Voice Assistant'}
        aria-label="Launch voice interaction"
        className={cn(
          'mb-2.5 inline-flex items-center justify-center rounded-full transition duration-200',
          onOpenVoiceMode
            ? 'cursor-pointer hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring'
            : 'cursor-default'
        )}
      >
        <VoiceOrb
          state={voiceState}
          size={compact ? 92 : 148}
          audioLevel={audioLevel}
        />
      </button>

      {onOpenVoiceMode && (
        <Badge className="mb-2.5">
          <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
          <span>Tap orb for Voice Mode</span>
        </Badge>
      )}

      <h2
        className={cn(
          'm-0 mb-2 font-bold tracking-tight',
          compact ? 'text-lg' : 'text-[26px]'
        )}
      >
        Aether Voice Assistant
      </h2>
      <p
        className={cn(
          'm-0 max-w-[480px] leading-relaxed text-muted-foreground',
          compact ? 'mb-4 text-[13px]' : 'mb-6 text-[14.5px]'
        )}
      >
        Ask anything across your documents and web sources—grounded answers with
        live citations and voice interaction.
      </p>

      <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3">
        {LAUNCHPAD_CARDS.map(card => (
          <button
            key={card.label}
            type="button"
            onClick={() => onSelectPrompt(card.prompt)}
            className="group cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Card className="flex h-full flex-col gap-1.5 p-3.5 transition duration-200 group-hover:-translate-y-0.5 group-hover:border-primary/50 group-hover:bg-secondary">
              <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-cyan-400">
                {card.icon === 'link' ? (
                  <Link2 size={13} />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>{card.label}</span>
              </div>
              <div className="text-[13px] leading-snug text-foreground">
                {card.prompt}
              </div>
            </Card>
          </button>
        ))}
      </div>
    </div>
  );
}
