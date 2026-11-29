import { Command } from 'lucide-react';
import { AUTH_BRAND_NAME } from '../../../constants';
import { cn } from '../../../utils';

export interface BrandMarkProps {
  className?: string;
  /** Solo el emblema, para la barra lateral plegada. */
  compact?: boolean;
  /** Usa el acento propio de la sidebar oscura. */
  onDark?: boolean;
}

export function BrandMark({ className, compact = false, onDark = false }: BrandMarkProps) {
  return (
    <div className={cn('flex items-center', className)} aria-label={AUTH_BRAND_NAME}>
      <span
        className={cn(
          'grid h-9 w-9 shrink-0 place-items-center rounded-[10px] shadow-sm',
          onDark ? 'bg-[var(--sb-brand)] text-[var(--sb-brand-text)]' : 'bg-accent text-accent-text',
        )}
      >
        <Command className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
      </span>
      {!compact && (
        <span
          className={cn(
            'ml-2.5 overflow-hidden whitespace-nowrap text-[15px] font-semibold tracking-tight',
            onDark ? 'text-[var(--sb-text)]' : 'text-text',
          )}
        >
          {AUTH_BRAND_NAME}
        </span>
      )}
    </div>
  );
}
