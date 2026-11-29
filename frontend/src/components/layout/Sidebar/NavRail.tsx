import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { BrandMark } from '../../ui/BrandMark';
import { useSessionStore } from '../../../store';
import type { NavGroup } from '../../../store/menuStore';
import type { NavGroupId } from '../../../constants';
import { NavRailItem } from './NavRailItem';
import { ProfileMenu } from './ProfileMenu';

export interface NavRailProps {
  groups: NavGroup[];
  activeId: NavGroupId | null;
  activeIndex: number;
  onSelect: (group: NavGroup) => void;
  loading?: boolean;
}

export function NavRail({ groups, activeId, activeIndex, onSelect, loading = false }: NavRailProps) {
  const user = useSessionStore((state) => state.user);
  const [focusIndex, setFocusIndex] = useState(Math.max(activeIndex, 0));
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setFocusIndex(Math.max(activeIndex, 0));
  }, [activeId, activeIndex]);

  const moveFocus = (next: number) => {
    const index = Math.min(Math.max(next, 0), groups.length - 1);
    if (index < 0) return;
    setFocusIndex(index);
    itemRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveFocus(focusIndex + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveFocus(focusIndex - 1);
        break;
      case 'Home':
        event.preventDefault();
        moveFocus(0);
        break;
      case 'End':
        event.preventDefault();
        moveFocus(groups.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <nav
      aria-label="Áreas"
      className="flex h-full w-16 shrink-0 flex-col items-center border-r border-[var(--sb-border)] bg-[var(--sb-rail)] py-3"
    >
      <div className="mb-4 flex h-11 items-center justify-center">
        <BrandMark compact onDark />
      </div>

      <ul role="list" onKeyDown={handleKeyDown} className="flex flex-1 flex-col items-center gap-1.5">
        {loading
          ? [0, 1, 2].map((index) => (
              <li key={index} className="grid h-11 w-11 place-items-center">
                <span className="skeleton h-7 w-7 rounded-lg" aria-hidden />
              </li>
            ))
          : groups.map((group, index) => (
              <NavRailItem
                key={group.id}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                group={group}
                active={group.id === activeId}
                onSelect={() => onSelect(group)}
                tabIndex={index === focusIndex ? 0 : -1}
                onFocus={() => setFocusIndex(index)}
              />
            ))}
      </ul>

      {user && <ProfileMenu variant="rail" user={user} />}
    </nav>
  );
}
