import type { ReactNode } from 'react';
import type { BadgeTone } from '../../../constants';
import { cn } from '../../../utils';

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  /** Compatible con llamadas antiguas; el estado se distingue por color y texto. */
  statusIcon?: 'processed' | 'paid' | 'solicitado' | 'none';
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'border-border bg-surface-soft text-text-secondary',
  success: 'border-success bg-success-soft text-success',
  warning: 'border-warning bg-warning-soft text-warning',
  error: 'border-error bg-error-soft text-error',
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-text-muted',
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-error',
};

export function Badge({ children, tone = 'neutral', dot = true, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium',
        toneClasses[tone],
        className,
      )}
    >
      {dot && <span aria-hidden className={cn('h-1.5 w-1.5 shrink-0 rounded-full', dotClasses[tone])} />}
      {children}
    </span>
  );
}
