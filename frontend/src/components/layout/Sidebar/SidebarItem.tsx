import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import type { NavItem } from '../../../constants';
import { useLowEndDevice } from '../../../hooks';
import { cn } from '../../../utils';

export interface SidebarItemProps {
  item: NavItem;
  rowIndex?: number;
  onNavigate?: () => void;
}

export function SidebarItem({ item, rowIndex = 0, onNavigate }: SidebarItemProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const reduce = useReducedMotion() ?? false;
  const lowEnd = useLowEndDevice();
  const active = location.pathname === item.path;
  const Icon = item.icon;
  const simple = reduce || lowEnd;
  const delay = simple ? 0 : Math.min(rowIndex, 7) * 0.02;

  return (
    <motion.li
      initial={simple ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={simple ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: simple ? 0.01 : 0.18, delay, ease: 'easeOut' }}
    >
      <button
        type="button"
        onClick={() => {
          navigate(item.path);
          onNavigate?.();
        }}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group relative flex h-9 w-full items-center rounded-lg px-3 text-[13.5px] font-medium transition-colors duration-150',
          'hover:bg-[var(--color-hover)] hover:text-text',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
          active ? 'bg-surface-soft text-text' : 'text-text-secondary',
        )}
      >
        {active && (
          <span className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-accent" aria-hidden />
        )}
        <Icon className="mr-2.5 h-4 w-4 shrink-0" aria-hidden />
        <span className="truncate">{item.label}</span>
      </button>
    </motion.li>
  );
}
