import type { ReactNode } from 'react';
import { CalendarDays, FileText, Inbox, Search, type LucideIcon } from 'lucide-react';
import { cn } from '../../../utils';

export type EmptyVariant = 'tabla' | 'busqueda' | 'periodo' | 'recibos';

const VARIANT_ICON: Record<EmptyVariant, LucideIcon> = {
  tabla: Inbox,
  busqueda: Search,
  periodo: CalendarDays,
  recibos: FileText,
};

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  variant?: EmptyVariant;
  /** Sobrescribe el icono del tipo de estado vacío. */
  icon?: LucideIcon;
}

export function EmptyState({
  title,
  description,
  action,
  className,
  variant = 'tabla',
  icon,
}: EmptyStateProps) {
  const Icon = icon ?? VARIANT_ICON[variant];
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-soft text-text-muted">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="text-sm font-medium text-text">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-text-secondary">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
