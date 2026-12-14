import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { VoiceState } from '@/types/api';

const DOT_STYLES: Record<VoiceState, string> = {
  idle: 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]',
  listening: 'bg-emerald-400 shadow-[0_0_8px_#34d399]',
  thinking: 'bg-purple-400 shadow-[0_0_8px_#a855f7]',
  speaking: 'bg-sky-400 shadow-[0_0_8px_#38bdf8]',
};

interface VoiceStatusBadgeProps {
  state: VoiceState;
  prefix?: string;
  className?: string;
}

export function VoiceStatusBadge({
  state,
  prefix,
  className,
}: VoiceStatusBadgeProps) {
  return (
    <Badge className={className}>
      <span className={cn('h-2 w-2 rounded-full', DOT_STYLES[state])} />
      <span className="capitalize">
        {prefix ? `${prefix} · ${state}` : state}
      </span>
    </Badge>
  );
}
