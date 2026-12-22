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
          ? 'border-destructive-border bg-destructive-surface text-destructive-ink'
          : 'border-success-border bg-success-surface text-success',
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
