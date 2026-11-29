import { useEffect } from 'react';
import { useSessionStore, useMenuStore } from '../../../store';
import { NavPanel } from './NavPanel';
import { NavRail } from './NavRail';
import { ProfileMenu } from './ProfileMenu';
import { SidebarNav } from './SidebarNav';
import { useActiveGroup } from './useActiveGroup';

export interface SidebarProps {
  /** Panel contextual plegado: queda solo el riel de 64 px. */
  collapsed?: boolean;
  variant?: 'desktop' | 'mobile';
  onNavigate?: () => void;
}

export function Sidebar({ collapsed = false, variant = 'desktop', onNavigate }: SidebarProps) {
  const user = useSessionStore((state) => state.user);
  const groups = useMenuStore((state) => state.groups);
  const loading = useMenuStore((state) => state.loading);
  const fetchMenu = useMenuStore((state) => state.fetchMenu);
  const { activeId, activeGroup, activeIndex, selectGroup } = useActiveGroup(groups);

  const perfilId = user?.activeProfile.id;
  useEffect(() => {
    if (variant === 'desktop' && perfilId !== undefined) void fetchMenu(perfilId);
  }, [fetchMenu, perfilId, variant]);

  if (!user) return null;

  if (variant === 'mobile') {
    return (
      <div className="onyx-sidebar flex h-full w-full flex-col bg-surface">
        <div className="min-h-0 flex-1 py-2">
          <SidebarNav perfilId={user.activeProfile.id} onNavigate={onNavigate} />
        </div>
        <ProfileMenu variant="panel" user={user} />
      </div>
    );
  }

  return (
    <aside className="onyx-sidebar fixed inset-y-0 left-0 z-40 hidden lg:flex">
      <NavRail
        groups={groups}
        activeId={activeId}
        activeIndex={activeIndex}
        onSelect={selectGroup}
        loading={loading}
      />
      <NavPanel
        group={activeGroup}
        activeIndex={Math.max(activeIndex, 0)}
        collapsed={collapsed}
        perfilId={user.activeProfile.id}
      />
    </aside>
  );
}
