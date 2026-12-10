import { cn } from '@/lib/utils';

import { Button } from './button';

interface AlertBannerProps {
  message: string;
  variant?: 'error' | 'success';
  onDismiss?: () => void;
  className?: string;
}

export function AlertBanner({
  message,
  variant = 'error',
  onDismiss,
  className,
}: AlertBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[13px]',
        variant === 'error'
          ? 'border-rose-500/35 bg-rose-500/12 text-rose-400'
          : 'border-emerald-500/35 bg-emerald-500/12 text-emerald-400',
        className
      )}
    >
      <span>{message}</span>
      {onDismiss && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onDismiss}
          className="h-7 px-2 text-current hover:bg-white/10"
        >
          Dismiss
        </Button>
      )}
    </div>
  );
}
