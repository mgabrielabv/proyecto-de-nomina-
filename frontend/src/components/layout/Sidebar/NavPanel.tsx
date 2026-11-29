import { useEffect, useRef, type KeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { MenuIcon, RotateCw, Search } from 'lucide-react';
import { DURATION, EASE, SIDEBAR_PANEL_WIDTH } from '../../../constants';
import { useLowEndDevice } from '../../../hooks';
import { useMenuStore, useUiStore } from '../../../store';
import type { NavGroup } from '../../../store/menuStore';
import { cn } from '../../../utils';
import { ScrollArea } from '../../ui/ScrollArea';
import { SidebarItem } from './SidebarItem';

export interface NavPanelProps {
  group: NavGroup | null;
  activeIndex: number;
  collapsed: boolean;
  perfilId: number | null;
  onNavigate?: () => void;
}

export function NavPanel({ group, activeIndex, collapsed, perfilId, onNavigate }: NavPanelProps) {
  const menuLoading = useMenuStore((state) => state.loading);
  const menuError = useMenuStore((state) => state.error);
  const fetchMenu = useMenuStore((state) => state.fetchMenu);
  const setCommandOpen = useUiStore((state) => state.setCommandOpen);
  const reduce = useReducedMotion() ?? false;
  const lowEnd = useLowEndDevice();
  const simple = reduce || lowEnd;
  const asideRef = useRef<HTMLElement>(null);
  const previousIndexRef = useRef(activeIndex);
  const dir = activeIndex >= previousIndexRef.current ? 1 : -1;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  useEffect(() => {
    previousIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    if (asideRef.current) asideRef.current.inert = collapsed;
  }, [collapsed]);

  /** Flechas y Home/End recorren las pantallas del grupo activo. */
  const handleListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
    if (buttons.length === 0) return;
    event.preventDefault();
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + step + buttons.length) % buttons.length;
    buttons[next].focus();
  };

  const contentVariants = {
    initial: { opacity: 0, y: simple ? 0 : dir * 8 },
    animate: { opacity: 1, y: 0, transition: { duration: simple ? DURATION.instant : 0.16, ease: EASE.out } },
    exit: { opacity: 0, y: simple ? 0 : -dir * 8, transition: { duration: simple ? DURATION.instant : 0.12, ease: EASE.in } },
  };

  const renderEstado = () => (
    <li className="py-1">
      <div className="rounded-xl border border-[var(--sb-border)] p-4 text-center">
        {menuError ? (
          <RotateCw className="mx-auto mb-2 h-5 w-5 text-[var(--sb-error)]" aria-hidden />
        ) : (
          <MenuIcon className="mx-auto mb-2 h-5 w-5 text-[var(--sb-text-muted)]" aria-hidden />
        )}
        <p className="text-xs font-semibold text-[var(--sb-text)]">
          {menuError ? 'Menú no disponible' : 'Sin opciones de menú'}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-[var(--sb-text-muted)]">
          {menuError ?? 'Tu perfil no tiene opciones de menú asignadas.'}
        </p>
        {menuError && (
          <button
            type="button"
            onClick={() => perfilId !== null && void fetchMenu(perfilId, true)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--sb-border)] bg-[var(--sb-active)] px-3 py-1.5 text-[11px] font-medium text-[var(--sb-text)] transition hover:border-[var(--sb-border-strong)] hover:bg-[var(--sb-hover)]"
          >
            <RotateCw className="h-3 w-3" />
            Reintentar
          </button>
        )}
      </div>
    </li>
  );

  return (
    <aside
      ref={asideRef}
      data-sidebar-panel
      aria-label={group?.label ?? 'Menú'}
      aria-hidden={collapsed}
      className={cn(
        'relative flex h-full shrink-0 flex-col overflow-hidden bg-[var(--sb-panel)] transition-[width] duration-300 ease-sidebar',
        collapsed ? 'pointer-events-none border-r-0' : 'pointer-events-auto border-r border-[var(--sb-border)]',
      )}
      style={{ width: collapsed ? 0 : SIDEBAR_PANEL_WIDTH }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={group?.id ?? 'estado'} variants={contentVariants} initial="initial" animate="animate" exit="exit" className="flex h-full min-h-0 flex-col">
          <header className="px-5 pb-4 pt-6">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--sb-text)]">Pantallas</p>
            <h2 className="text-[15px] font-semibold tracking-tight text-[var(--sb-text-strong)]">{group?.label ?? 'Menú'}</h2>
            <p className="mt-0.5 text-xs leading-snug text-[var(--sb-text-muted)]">{group?.description ?? 'Opciones disponibles para tu perfil'}</p>
          </header>

          <ScrollArea axis="y" className="min-h-0 flex-1">
            <ul aria-busy={menuLoading} onKeyDown={handleListKeyDown} className="mx-3 space-y-0.5 pb-4">
              {menuLoading
                ? [0, 1, 2, 3].map((index) => (
                    <li key={index} className="flex h-10 items-center gap-3">
                      <span className="skeleton h-4 w-4 shrink-0 rounded" aria-hidden />
                      <span className="skeleton h-3 w-24 rounded" aria-hidden />
                    </li>
                  ))
                : menuError || !group
                  ? renderEstado()
                  : group.items.map((item, index) => (
                      <SidebarItem key={item.path} item={item} rowIndex={index} onNavigate={onNavigate} />
                    ))}
            </ul>
          </ScrollArea>

          <footer className="shrink-0 border-t border-[var(--sb-border)] p-3">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Buscar pantallas"
              aria-keyshortcuts="Control+K Meta+K"
              className="flex h-9 w-full items-center gap-2 rounded-lg border border-[var(--sb-border)] bg-[var(--sb-chip)] px-2.5 text-xs font-medium text-[var(--sb-text)] transition-colors duration-150 hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text-strong)]"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="flex-1 truncate text-left">Buscar pantallas…</span>
              <kbd className="shrink-0 rounded border border-[var(--sb-border)] px-1.5 py-0.5 font-sans text-[10px] text-[var(--sb-text)]">
                {isMac ? '⌘K' : 'Ctrl K'}
              </kbd>
            </button>
          </footer>
        </motion.div>
      </AnimatePresence>
    </aside>
  );
}
