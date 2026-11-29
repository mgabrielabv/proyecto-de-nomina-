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
        data-sb-row
        onClick={() => {
          navigate(item.path);
          onNavigate?.();
        }}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group relative flex h-10 w-full items-center rounded-lg px-3 text-[13.5px] font-medium transition-colors duration-150',
          'hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text-strong)]',
          active ? 'bg-[var(--sb-active)] text-[var(--sb-text-strong)]' : 'text-[var(--sb-text)]',
        )}
      >
        {active && (
          <span data-sb-row-indicator className="absolute left-0 top-[11px] h-[18px] w-[2px] rounded-full bg-[var(--sb-brand)]" aria-hidden />
        )}
        <span data-sb-row-icon-wrap className="mr-2.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--sb-chip)]">
          <Icon data-sb-row-icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="truncate">{item.label}</span>
      </button>
    </motion.li>
  );
}
