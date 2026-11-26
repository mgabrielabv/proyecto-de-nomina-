import { BrandMark } from '../../ui/BrandMark';
import { useSessionStore } from '../../../store';
import { cn } from '../../../utils';
import { ProfileMenu } from './ProfileMenu';
import { SidebarNav } from './SidebarNav';

export interface SidebarProps {
  /** Plegada solo en escritorio: se convierte en una tira de iconos. */
  collapsed?: boolean;
  variant?: 'desktop' | 'mobile';
  onNavigate?: () => void;
}

export function Sidebar({ collapsed = false, variant = 'desktop', onNavigate }: SidebarProps) {
  const user = useSessionStore((state) => state.user);
  const plegada = variant === 'desktop' && collapsed;

  if (!user) return null;

  const layoutId = variant === 'mobile' ? 'sidebar-active-mobile' : 'sidebar-active';

  return (
    <aside
      data-collapsed={plegada || undefined}
      aria-label="Barra lateral de navegación"
      className={cn(
        'flex flex-col overflow-hidden border-border bg-surface',
        variant === 'desktop'
          ? 'fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar-w,240px)] transition-[width] duration-300 ease-sidebar will-change-[width] lg:flex'
          : 'relative flex h-full w-full border-none bg-transparent',
        variant === 'desktop' && 'border-r',
        plegada && 'items-center',
      )}
    >
      <div className={cn('flex h-20 shrink-0 items-center', plegada ? 'justify-center px-0' : 'px-5')}>
        <BrandMark compact={plegada} />
      </div>

      <div className="min-h-0 w-full flex-1">
        <SidebarNav
          perfilId={user.activeProfile.id}
          layoutId={layoutId}
          onNavigate={onNavigate}
          collapsed={plegada}
        />
      </div>

      <ProfileMenu user={user} compact={plegada} />
    </aside>
  );
}
