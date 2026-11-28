import { useEffect, useState, type RefObject } from 'react';

export interface ScrollShadows {
  left: boolean;
  right: boolean;
  top: boolean;
}

/** Indica qué bordes del contenedor tienen contenido más allá de la vista. */
export function useScrollShadows(ref: RefObject<HTMLElement | null>): ScrollShadows {
  const [shadows, setShadows] = useState<ScrollShadows>({ left: false, right: false, top: false });

  useEffect(() => {
    const element = ref.current;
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
  }, [ref]);

  return shadows;
}
