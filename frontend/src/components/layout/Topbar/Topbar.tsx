import { useState, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Menu, PanelLeft, Search } from 'lucide-react';
import { dropdownVariants } from '../../../animations/variants';
import { PageHeader } from '../../ui/PageHeader';
import { ThemeToggle } from '../../ui/ThemeToggle';
import { Tooltip } from '../../ui/Tooltip';
import { Avatar } from '../../ui/Avatar';
import { useSessionStore, useUiStore } from '../../../store';
import { useClickOutside } from '../../../hooks';
import { NotificationPanel } from '../NotificationPanel';

export interface TopbarProps {
  title: string;
  description?: string;
  panelCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onOpenDrawer: () => void;
}

export function Topbar({ title, description, panelCollapsed = false, onToggleSidebar, onOpenDrawer }: TopbarProps) {
  const user = useSessionStore((state) => state.user);
  const notifications = useUiStore((state) => state.notifications);
  const setCommandOpen = useUiStore((state) => state.setCommandOpen);
  const loadNotifications = useUiStore((state) => state.loadNotifications);
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  useClickOutside(bellRef, () => setBellOpen(false), bellOpen);

  if (!user) return null;

  const unreadCount = notifications.filter((item) => !item.read).length;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center gap-2 border-b border-border bg-surface/90 px-4 backdrop-blur-xl sm:gap-3 sm:px-6">
      <Tooltip content="Abrir menú">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Abrir menú de navegación"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-text-secondary transition-colors duration-200 hover:border-border-strong hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>
      </Tooltip>

      {onToggleSidebar && (
        <Tooltip content={panelCollapsed ? 'Desplegar barra lateral' : 'Plegar barra lateral'}>
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={panelCollapsed ? 'Desplegar barra lateral' : 'Plegar barra lateral'}
            aria-expanded={!panelCollapsed}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-text-secondary transition-colors duration-200 hover:border-border-strong hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface lg:flex"
          >
            <PanelLeft className="h-[18px] w-[18px]" aria-hidden />
          </button>
        </Tooltip>
      )}

      <div className="min-w-0 flex-1">
        <div className="hidden min-w-0 lg:block">
          <PageHeader title={title} description={description} />
        </div>
        <div className="min-w-0 lg:hidden">
          <h1 className="truncate text-base font-semibold tracking-tight text-text">{title}</h1>
          {description && <p className="truncate text-xs text-text-muted">{description}</p>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Tooltip content="Buscar pantallas">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Buscar pantallas"
            aria-keyshortcuts="Control+K Meta+K"
            className="flex h-9 w-9 shrink-0 items-center gap-2 rounded-lg border border-border bg-surface-soft px-0 text-text-muted transition-colors duration-150 hover:border-border-strong hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:w-44 sm:px-2.5 lg:w-56 xl:w-64"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden />
            <span className="hidden flex-1 truncate text-left text-sm sm:inline">Buscar pantallas…</span>
            <kbd className="hidden shrink-0 rounded border border-border px-1.5 py-0.5 font-sans text-[10px] sm:inline">
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          </button>
        </Tooltip>

        <ThemeToggle className="h-9 w-9 shrink-0" />

        <div className="relative shrink-0" ref={bellRef}>
          <Tooltip content="Notificaciones">
            <button
              type="button"
              onClick={() => {
                if (!bellOpen) void loadNotifications();
                setBellOpen((current) => !current);
              }}
              aria-label="Notificaciones"
              aria-expanded={bellOpen}
              aria-haspopup="true"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-secondary transition-colors duration-200 hover:border-border-strong hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <Bell className="h-[18px] w-[18px]" aria-hidden />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-border bg-error-soft px-1 text-[10px] font-semibold text-error">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </Tooltip>
          <AnimatePresence>
            {bellOpen && (
              <motion.div
                variants={dropdownVariants}
                initial="hidden"
                animate="show"
                exit="exit"
                className="absolute right-0 top-[calc(100%+6px)] z-50 w-[92vw] max-w-sm origin-top-right"
              >
                <NotificationPanel onClose={() => setBellOpen(false)} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <Tooltip content="Perfil">
          <button
            type="button"
            aria-label="Perfil"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <Avatar name={user.name} size="sm" />
          </button>
        </Tooltip>
      </div>
    </header>
  );
}
