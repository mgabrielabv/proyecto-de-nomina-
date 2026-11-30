import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronRight, LogOut, Settings } from 'lucide-react';
import { menuVariants } from '../../../../animations/variants';
import { ROUTES } from '../../../../constants';
import { useClickOutside, useLowEndDevice } from '../../../../hooks';
import { useSessionStore } from '../../../../store';
import type { ProfileRef, SessionUser } from '../../../../types';
import { cn, getRoleHomePath, profileToRole } from '../../../../utils';
import { Avatar } from '../../../ui/Avatar';
import { ScrollArea } from '../../../ui/ScrollArea';
import { Tooltip } from '../../../ui/Tooltip';

export interface ProfileMenuProps {
  user: SessionUser;
  /** rail: solo avatar en el riel; panel: bloque ancho al pie del panel. */
  variant?: 'rail' | 'panel';
  /** Compatibilidad con la versión anterior del componente. */
  compact?: boolean;
}

export function ProfileMenu({ user, variant, compact }: ProfileMenuProps) {
  const rail = variant === 'rail' || (variant === undefined && compact === true);
  const reduce = useReducedMotion() ?? false;
  const lowEnd = useLowEndDevice();
  const navigate = useNavigate();
  const setActiveProfile = useSessionStore((state) => state.setActiveProfile);
  const clearSession = useSessionStore((state) => state.clearSession);
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useClickOutside(menuRef, () => setOpen(false), open);

  const toggleMenu = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const width = 288;
      const bottom = Math.max(12, window.innerHeight - rect.bottom);
      const left = Math.max(8, Math.min(rect.right + 12, window.innerWidth - width - 8));
      const maxHeight = Math.max(160, window.innerHeight - bottom - 12);
      setMenuStyle({ position: 'fixed', left, bottom, width, maxHeight });
    }
    setOpen((current) => !current);
  };

  const canSwitch = user.profiles.length > 1;

  const handleSwitchProfile = (profile: ProfileRef) => {
    setActiveProfile(profile);
    setOpen(false);
    navigate(getRoleHomePath(profileToRole(profile.nombre)), { replace: true });
  };

  const handleSignOut = () => {
    setOpen(false);
    clearSession();
    navigate('/login', { replace: true });
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]') ?? [],
    );
    if (items.length === 0) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  };

  const trigger = (
    <button
      ref={triggerRef}
      type="button"
      onClick={toggleMenu}
      onMouseDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      aria-expanded={open}
      aria-haspopup="menu"
      aria-label={rail ? 'Perfil y sesión' : undefined}
      className={cn(
        'flex items-center rounded-xl border border-transparent text-left transition-colors duration-200 hover:bg-[var(--sb-hover)]',
        rail ? 'h-10 w-10 justify-center p-0' : 'w-full px-2.5 py-2.5',
        open && 'bg-[var(--sb-active)]',
      )}
    >
      <Avatar
        data-sb-avatar
        name={user.name}
        size="sm"
        className={rail ? cn('!h-10 !w-10', open && 'ring-2 ring-[var(--sb-brand)] ring-offset-2 ring-offset-[var(--sb-rail)]') : undefined}
      />
      {!rail && (
        <>
          <div className="ml-3 min-w-0 flex-1 overflow-hidden whitespace-nowrap text-left">
            <p className="truncate text-sm font-semibold text-[var(--sb-text-strong)]">{user.name}</p>
            <p className="truncate text-xs text-[var(--sb-text-muted)]">{user.activeProfile.nombre}</p>
          </div>
          <ChevronRight
            className={cn(
              'h-4 w-4 shrink-0 text-[var(--sb-text-muted)] transition-transform duration-200 ease-sidebar',
              open && 'rotate-90',
            )}
            aria-hidden
          />
        </>
      )}
    </button>
  );

  return (
    <div
      ref={menuRef}
      onKeyDown={handleMenuKeyDown}
      className={cn('relative', rail ? 'p-2' : 'border-t border-[var(--sb-border)] p-3')}
    >
      {rail ? (
        <Tooltip content="Perfil y sesión" side="right" delay={150} arrow>
          {trigger}
        </Tooltip>
      ) : (
        trigger
      )}

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              role="menu"
              aria-label="Perfil y sesión"
              // El menú vive en un portal, fuera del ref que vigila
              // useClickOutside. Sin esto, un mousedown sobre una opción cierra
              // el menú antes del click y el botón parece no responder.
              onMouseDown={(event) => event.stopPropagation()}
              onTouchStart={(event) => event.stopPropagation()}
              variants={menuVariants}
              initial={reduce || lowEnd ? false : 'hidden'}
              animate={reduce || lowEnd ? undefined : 'show'}
              exit={reduce || lowEnd ? undefined : 'exit'}
              style={menuStyle}
              className="onyx-sidebar menu-surface z-[60] overflow-hidden rounded-xl border border-[var(--sb-border)] bg-[var(--sb-panel)] p-1.5 shadow-popover"
            >
              <ScrollArea axis="y" className="max-h-[inherit]">
                <div className="px-2.5 py-1.5">
                  <p className="truncate text-sm font-semibold text-[var(--sb-text-strong)]">{user.name}</p>
                  <p className="truncate text-xs text-[var(--sb-text-muted)]">{user.activeProfile.nombre}</p>
                </div>
              <div className="my-1 h-px bg-[var(--sb-border)]" />
              {canSwitch && (
                <>
                  <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--sb-text-muted)]">
                    Cambiar de perfil
                  </p>
                  <ul className="space-y-0.5">
                    {user.profiles.map((profile) => {
                      const active = profile.id === user.activeProfile.id;
                      return (
                        <li key={profile.id}>
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            onClick={() => handleSwitchProfile(profile)}
                            className={cn(
                              'flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-150 hover:bg-[var(--sb-hover)]',
                              active
                                ? 'font-medium text-[var(--sb-text)]'
                                : 'text-[var(--sb-text-secondary)] hover:text-[var(--sb-text)]',
                            )}
                          >
                            <span className="truncate">{profile.nombre}</span>
                            {active && <Check className="h-4 w-4 shrink-0 text-[var(--sb-brand)]" aria-hidden />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="my-1.5 h-px bg-[var(--sb-border)]" />
                </>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  navigate(getRoleHomePath(user.role));
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--sb-text-secondary)] transition-colors duration-150 hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text)]"
              >
                <Settings className="h-4 w-4" aria-hidden />
                Mi espacio
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  navigate(ROUTES.settings);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--sb-text-secondary)] transition-colors duration-150 hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text)]"
              >
                <Settings className="h-4 w-4" aria-hidden />
                Configuración
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--sb-error)] transition-colors duration-150 hover:bg-[var(--sb-error-soft)]"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Cerrar sesión
              </button>
              </ScrollArea>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
