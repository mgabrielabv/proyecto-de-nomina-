import { OverlayScrollbarsComponent } from 'overlayscrollbars-react';
import { useMemo, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../../utils/cn';

export type ScrollAxis = 'both' | 'x' | 'y' | 'none';

export interface ScrollAreaProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  children: ReactNode;
  /** Ejes con scroll; los demás se recortan sin barra nativa. */
  axis?: ScrollAxis;
  theme?: string;
  autoHide?: 'never' | 'scroll' | 'leave' | 'move';
  autoHideDelay?: number;
  /** Expone el viewport real para medir desplazamiento y sombras. */
  onViewport?: (viewport: HTMLElement | null) => void;
}

/**
 * Envoltorio único para todas las áreas desplazables. Sustituye a la
 * scrollbar nativa: Chrome ignora `::-webkit-scrollbar` en cuanto en CSS
 * aparece cualquier `scrollbar-width`/`scrollbar-color`.
 */
export function ScrollArea({
  children,
  axis = 'both',
  theme = 'os-theme-onyx',
  autoHide = 'leave',
  autoHideDelay = 500,
  onViewport,
  className,
  ...rest
}: ScrollAreaProps) {
  const options = useMemo(
    () => ({
      overflow: {
        x: axis === 'y' || axis === 'none' ? ('hidden' as const) : ('scroll' as const),
        y: axis === 'x' || axis === 'none' ? ('hidden' as const) : ('scroll' as const),
      },
      scrollbars: { theme, autoHide, autoHideDelay, clickScroll: true as const },
    }),
    [axis, theme, autoHide, autoHideDelay],
  );

  return (
    <OverlayScrollbarsComponent
      {...rest}
      className={cn('os-theme-onyx', className)}
      options={options}
      events={{
        initialized: (instance) => onViewport?.(instance.elements().viewport),
        destroyed: () => onViewport?.(null),
      }}
    >
      {children}
    </OverlayScrollbarsComponent>
  );
}
