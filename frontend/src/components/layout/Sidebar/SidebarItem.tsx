import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { SPRING } from '../../../constants';
import type { NavItem } from '../../../constants';
import { cn } from '../../../utils';
import { Tooltip } from '../../ui/Tooltip';

export interface SidebarItemProps {
  item: NavItem;
  layoutId: string;
  onNavigate?: () => void;
  /** Variantes heredadas del panel para la entrada escalonada de las filas;
      sin ella la fila no participa en la animación del panel. */
  rowVariants?: Variants;
  /** En la tira plegada solo se ve el icono y el nombre va en tooltip. */
  collapsed?: boolean;
}

export function SidebarItem({
  item,
  layoutId,
  onNavigate,
  rowVariants,
  collapsed = false,
}: SidebarItemProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const active = location.pathname === item.path;
  const Icon = item.icon;

  const handleClick = () => {
    navigate(item.path);
    onNavigate?.();
  };

  const button = (
    <motion.button
      type="button"
      onClick={handleClick}
      variants={rowVariants}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
      whileHover={reduce ? undefined : { x: collapsed ? 0 : 2 }}
      whileTap={reduce ? undefined : { scale: 0.985 }}
      className={cn(
        'group relative flex w-full items-center rounded-xl py-2.5 text-sm font-medium transition-colors duration-200',
        collapsed ? 'justify-center px-0' : 'px-3',
        active ? 'text-text' : 'text-text-secondary hover:text-text',
      )}
    >
      {active && (
        <motion.span
          layoutId={layoutId}
          transition={reduce ? { duration: 0.01 } : SPRING.soft}
          className="absolute inset-0 rounded-xl border border-border bg-surface shadow-sm"
        />
      )}
      <Icon className={cn('relative h-[18px] w-[18px] shrink-0', !collapsed && 'mr-3')} aria-hidden />
      {!collapsed && <span className="relative truncate">{item.label}</span>}
    </motion.button>
  );

  return (
    <li>
      {collapsed ? (
        <Tooltip content={item.label} side="right" delay={150}>
          {button}
        </Tooltip>
      ) : (
        button
      )}
    </li>
  );
}
