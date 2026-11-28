import { useLocation } from 'react-router-dom';
import { PAGE_TITLES } from '../../../constants';
import { useActiveGroup } from '../../layout/Sidebar';
import { useMenuStore } from '../../../store';
import { cn } from '../../../utils';

export interface BreadcrumbsProps {
  /** Título de respaldo para rutas sin entrada en PAGE_TITLES. */
  fallbackTitle?: string;
  className?: string;
}

/** Migas de pan de la barra superior; la página conserva el único h1. */
export function Breadcrumbs({ fallbackTitle, className }: BreadcrumbsProps) {
  const location = useLocation();
  const groups = useMenuStore((state) => state.groups);
  const { activeGroup } = useActiveGroup(groups);
  const title = PAGE_TITLES[location.pathname] ?? fallbackTitle ?? 'Onyx';
  const group = activeGroup?.label ?? 'Onyx';

  return (
    <>
      <nav aria-label="Migas de pan" className={cn('hidden min-w-0 lg:block', className)}>
        <ol className="flex min-w-0 items-center gap-2 text-sm">
          <li className="shrink-0 text-text-muted">{group}</li>
          <li aria-hidden className="shrink-0 text-text-muted">/</li>
          <li className="min-w-0 truncate font-medium text-text" aria-current="page">
            {title}
          </li>
        </ol>
      </nav>
      <p className={cn('min-w-0 truncate text-sm font-medium text-text lg:hidden', className)}>{title}</p>
    </>
  );
}
