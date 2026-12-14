import { Menu, Mic, Volume2, VolumeX } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { VoiceStatusBadge } from '@/components/voice/VoiceStatusBadge';
import type { VoiceState } from '@/types/api';

interface ChatHeaderProps {
  title: string;
  voiceState: VoiceState;
  autoSpeak: boolean;
  onOpenSidebar: () => void;
  onOpenVoiceMode: () => void;
  onToggleAutoSpeak: () => void;
}

export function ChatHeader({
  title,
  voiceState,
  autoSpeak,
  onOpenSidebar,
  onOpenVoiceMode,
  onToggleAutoSpeak,
}: ChatHeaderProps) {
  return (
    <header className="z-10 flex h-15 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 backdrop-blur-md md:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          variant="secondary"
          size="icon"
          onClick={onOpenSidebar}
          aria-label="Open sidebar"
          className="md:hidden"
        >
          <Menu size={17} />
        </Button>
        <h1 className="m-0 truncate text-[15px] font-semibold">{title}</h1>
        <VoiceStatusBadge
          state={voiceState}
          className="hidden sm:inline-flex"
        />
      </div>

      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onOpenVoiceMode}>
          <Mic size={14} />
          <span>Voice Mode</span>
        </Button>
        <Button
          variant={autoSpeak ? 'default' : 'secondary'}
          size="sm"
          onClick={onToggleAutoSpeak}
          aria-pressed={autoSpeak}
        >
          {autoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
          <span>{autoSpeak ? 'Voice On' : 'Voice Off'}</span>
        </Button>
      </div>
    </header>
  );
}
