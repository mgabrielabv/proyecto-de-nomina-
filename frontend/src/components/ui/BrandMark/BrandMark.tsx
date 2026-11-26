import { Command } from 'lucide-react';
import { AUTH_BRAND_NAME } from '../../../constants';
import { cn } from '../../../utils';

export interface BrandMarkProps {
  className?: string;
  /** Solo el emblema, para la barra lateral plegada. */
  compact?: boolean;
}

export function BrandMark({ className, compact = false }: BrandMarkProps) {
  return (
    <div className={cn('flex items-center', className)} aria-label={AUTH_BRAND_NAME}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent text-accent-text shadow-sm">
        <Command className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
      </span>
      {!compact && (
        <span className="ml-2.5 overflow-hidden whitespace-nowrap text-[15px] font-semibold tracking-tight text-text">
          {AUTH_BRAND_NAME}
        </span>
      )}
    </div>
  );
}
