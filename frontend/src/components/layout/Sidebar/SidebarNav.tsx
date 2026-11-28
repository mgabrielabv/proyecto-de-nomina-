import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MenuIcon, RotateCw } from 'lucide-react';
import type { NavGroupId } from '../../../constants';
import { useMenuStore } from '../../../store';
import { cn } from '../../../utils';
import { ScrollArea } from '../../ui/ScrollArea';
import { SidebarItem } from './SidebarItem';
import { groupForPath } from './useActiveGroup';

export interface SidebarNavProps {
  perfilId: number;
  onNavigate?: () => void;
}

/**
 * Navegación del drawer móvil: chips de grupo arriba y pantallas del grupo
 * seleccionado debajo. El riel y el panel de escritorio viven en NavRail y
 * NavPanel; aquí no hay acordeones ni buscador.
 */
export function SidebarNav({ perfilId, onNavigate }: SidebarNavProps) {
  const location = useLocation();
  const groups = useMenuStore((state) => state.groups);
  const menuPerfilId = useMenuStore((state) => state.perfilId);
  const loading = useMenuStore((state) => state.loading);
  const error = useMenuStore((state) => state.error);
  const fetchMenu = useMenuStore((state) => state.fetchMenu);
  const [selectedId, setSelectedId] = useState<NavGroupId | null>(null);

  useEffect(() => {
    void fetchMenu(perfilId);
  }, [fetchMenu, perfilId]);

  const pending = loading || menuPerfilId !== perfilId;
  const groupFromRoute = groupForPath(groups, location.pathname);
  const group =
    groups.find((candidate) => candidate.id === selectedId) ??
    groupFromRoute ??
    groups[0] ??
    null;

  return (
    <nav aria-label="Navegación principal" aria-busy={pending} className="flex h-full min-h-0 flex-col">
      <ScrollArea axis="x" className="sidebar-chips shrink-0 px-1 pb-3 pt-1">
        <div className="flex snap-x snap-mandatory gap-2">
          {pending
            ? [0, 1, 2, 3].map((index) => (
                <span key={index} className="skeleton h-9 w-24 shrink-0 rounded-lg" aria-hidden />
              ))
            : groups.map((candidate) => {
                const Icon = candidate.icon;
                const active = candidate.id === group?.id;
                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setSelectedId(candidate.id)}
                    aria-pressed={active}
                    className={cn(
                      'flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      active
                        ? 'border-accent bg-accent text-accent-text'
                        : 'border-border bg-surface text-text-secondary hover:bg-surface-soft hover:text-text',
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    {candidate.label}
                  </button>
                );
              })}
        </div>
      </ScrollArea>

      <ScrollArea axis="y" className="min-h-0 flex-1">
        {pending ? (
          <ul className="space-y-1" aria-label="Cargando opciones">
            {[0, 1, 2, 3].map((index) => (
              <li key={index} className="flex h-9 items-center gap-3 px-3">
                <span className="skeleton h-4 w-4 shrink-0 rounded" aria-hidden />
                <span className="skeleton h-3 w-28 rounded" aria-hidden />
              </li>
            ))}
          </ul>
        ) : !group ? (
          <div className="rounded-xl border border-border p-4 text-center">
            {error ? (
              <RotateCw className="mx-auto mb-2 h-5 w-5 text-error" aria-hidden />
            ) : (
              <MenuIcon className="mx-auto mb-2 h-5 w-5 text-text-muted" aria-hidden />
            )}
            <p className="text-xs font-semibold text-text">
              {error ? 'Menú no disponible' : 'Sin opciones de menú'}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
              {error ?? 'Tu perfil no tiene opciones de menú asignadas.'}
            </p>
            {error && (
              <button
                type="button"
                onClick={() => void fetchMenu(perfilId, true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-soft px-3 py-1.5 text-[11px] font-medium text-text"
              >
                <RotateCw className="h-3 w-3" />
                Reintentar
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="px-3 pb-2 pt-1 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item, index) => (
                <SidebarItem key={item.path} item={item} rowIndex={index} onNavigate={onNavigate} />
              ))}
            </ul>
          </>
        )}
      </ScrollArea>
    </nav>
  );
}
