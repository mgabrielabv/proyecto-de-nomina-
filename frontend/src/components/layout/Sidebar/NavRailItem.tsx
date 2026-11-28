import { forwardRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { SPRING } from '../../../constants';
import type { NavGroupMeta } from '../../../constants';
import { useLowEndDevice } from '../../../hooks';
import { cn } from '../../../utils';
import { Tooltip } from '../../ui/Tooltip';

export interface NavRailItemProps {
  group: NavGroupMeta;
  active: boolean;
  onSelect: () => void;
  tabIndex: number;
  onFocus?: () => void;
}

export const NavRailItem = forwardRef<HTMLButtonElement, NavRailItemProps>(function NavRailItem(
  { group, active, onSelect, tabIndex, onFocus },
  ref,
) {
  const reduce = useReducedMotion() ?? false;
  const lowEnd = useLowEndDevice();
  const Icon = group.icon;

  const button = (
    <motion.button
      ref={ref}
      type="button"
      onClick={onSelect}
      onFocus={onFocus}
      tabIndex={tabIndex}
      aria-label={group.label}
      aria-current={active ? 'true' : undefined}
      whileTap={reduce || lowEnd ? undefined : { scale: 0.94 }}
      className={cn(
        'relative flex h-11 w-11 items-center justify-center rounded-xl text-text-secondary transition-colors duration-150',
        'hover:bg-[var(--color-hover)] hover:text-text',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
        active && 'bg-surface-soft text-text',
      )}
    >
      {active && (
        <motion.span
          layoutId="rail-indicator"
          transition={reduce ? { duration: 0.01 } : SPRING.snappy}
          className="absolute -left-[10px] top-2.5 h-6 w-[3px] rounded-full bg-accent"
        />
      )}
      <Icon className="h-5 w-5" aria-hidden />
    </motion.button>
  );

  return (
    <li className="flex justify-center">
      <Tooltip content={group.label} side="right" delay={120}>
        {button}
      </Tooltip>
    </li>
  );
});
