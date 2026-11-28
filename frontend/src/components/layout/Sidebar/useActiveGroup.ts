import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { NAV_GROUP_META, type NavGroupId } from '../../../constants';
import type { NavGroup } from '../../../store/menuStore';

const LAST_VISITED_KEY = 'onyx:nav:last';

export type LastVisited = Partial<Record<NavGroupId, string>>;

const VALID_IDS = new Set<string>(NAV_GROUP_META.map((group) => group.id));

export function readLastVisited(): LastVisited {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(LAST_VISITED_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: LastVisited = {};
    Object.entries(parsed).forEach(([key, value]) => {
      if (VALID_IDS.has(key) && typeof value === 'string' && value.startsWith('/')) {
        result[key as NavGroupId] = value;
      }
    });
    return result;
  } catch {
    return {};
  }
}

export function writeLastVisited(value: LastVisited): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(LAST_VISITED_KEY, JSON.stringify(value));
  } catch {
    // Sin persistencia el recuerdo vive solo durante esta sesión de React.
  }
}

/** Grupo dueño de la ruta: coincidencia exacta y, si no, prefijo más largo. */
export function groupForPath(groups: NavGroup[], pathname: string): NavGroup | null {
  let best: NavGroup | null = null;
  let bestLength = -1;
  groups.forEach((group) => {
    group.items.forEach((item) => {
      const matches = pathname === item.path || pathname.startsWith(`${item.path}/`);
      if (matches && item.path.length > bestLength) {
        best = group;
        bestLength = item.path.length;
      }
    });
  });
  return best;
}

export interface ActiveGroupResult {
  activeId: NavGroupId | null;
  activeGroup: NavGroup | null;
  activeIndex: number;
  lastVisited: LastVisited;
  /** Navega a la última pantalla del grupo o, si ya no existe, a la primera. */
  selectGroup: (group: NavGroup) => void;
}

export function useActiveGroup(groups: NavGroup[]): ActiveGroupResult {
  const location = useLocation();
  const navigate = useNavigate();
  const [lastVisited, setLastVisited] = useState<LastVisited>(readLastVisited);
  const lastActiveRef = useRef<NavGroupId | null>(null);

  const resolved = useMemo(
    () => groupForPath(groups, location.pathname),
    [groups, location.pathname],
  );
  const activeId = resolved?.id ?? lastActiveRef.current ?? groups[0]?.id ?? null;
  const activeGroup = groups.find((group) => group.id === activeId) ?? null;
  const activeIndex = groups.findIndex((group) => group.id === activeId);

  useEffect(() => {
    if (resolved) lastActiveRef.current = resolved.id;
  }, [resolved]);

  // Cada ruta recuerda su pantalla dentro del grupo activo, incluso si la ruta
  // no pertenece al menú (por ejemplo, el inicio del perfil).
  useEffect(() => {
    if (!activeGroup) return;
    setLastVisited((current) => {
      if (current[activeGroup.id] === location.pathname) return current;
      const next = { ...current, [activeGroup.id]: location.pathname };
      writeLastVisited(next);
      return next;
    });
  }, [activeGroup, location.pathname]);

  const selectGroup = useCallback(
    (group: NavGroup) => {
      const remembered = lastVisited[group.id];
      const stillValid = remembered && group.items.some((item) => item.path === remembered);
      const path = stillValid ? remembered : group.items[0]?.path;
      if (path) {
        lastActiveRef.current = group.id;
        navigate(path);
      }
    },
    [lastVisited, navigate],
  );

  return { activeId, activeGroup, activeIndex, lastVisited, selectGroup };
}
