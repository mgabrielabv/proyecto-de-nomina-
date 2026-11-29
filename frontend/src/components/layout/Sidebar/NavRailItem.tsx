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
      data-sb-rail-item
      onClick={onSelect}
      onFocus={onFocus}
      tabIndex={tabIndex}
      aria-label={group.label}
      aria-current={active ? 'true' : undefined}
      whileTap={reduce || lowEnd ? undefined : { scale: 0.94 }}
      className={cn(
        'relative flex h-11 w-11 items-center justify-center rounded-xl text-[var(--sb-text)] transition-colors duration-150',
        'hover:bg-[var(--sb-rail-hover)] hover:text-[var(--sb-text-strong)]',
        active && 'bg-[var(--sb-rail-active)] text-[var(--sb-text-strong)] shadow-[0_0_0_1px_var(--sb-border)]',
      )}
    >
      {active && (
        <motion.span
          layoutId="rail-indicator"
          data-sb-indicator
          transition={reduce ? { duration: 0.01 } : SPRING.snappy}
          className="absolute -left-[10px] top-[11px] h-[22px] w-[3px] rounded-full bg-[var(--sb-brand)]"
        />
      )}
      <Icon data-sb-icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
    </motion.button>
  );

  return (
    <li className="flex justify-center">
      <Tooltip content={group.label} side="right" delay={150} arrow>
        {button}
      </Tooltip>
    </li>
  );
});
