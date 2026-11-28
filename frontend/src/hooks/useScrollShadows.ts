import { useEffect, useState, type RefObject } from 'react';

export interface ScrollShadows {
  left: boolean;
  right: boolean;
  top: boolean;
}

type ShadowTarget = HTMLElement | null | undefined | RefObject<HTMLElement | null>;

function resolveTarget(target: ShadowTarget): HTMLElement | null {
  if (!target) return null;
  return 'current' in target ? target.current : target;
}

/** Indica qué bordes del contenedor tienen contenido más allá de la vista. */
export function useScrollShadows(target: ShadowTarget): ScrollShadows {
  const [shadows, setShadows] = useState<ScrollShadows>({ left: false, right: false, top: false });

  useEffect(() => {
    const element = resolveTarget(target);
    if (!element) return;

    const update = () => {
      setShadows({
        left: element.scrollLeft > 1,
        right: element.scrollLeft + element.clientWidth < element.scrollWidth - 1,
        top: element.scrollTop > 1,
      });
    };
    update();
    element.addEventListener('scroll', update, { passive: true });

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(element);
    Array.from(element.children).forEach((child) => observer?.observe(child));

    return () => {
      element.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [target]);

  return shadows;
}
