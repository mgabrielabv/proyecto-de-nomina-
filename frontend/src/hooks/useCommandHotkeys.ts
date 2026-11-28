import { useEffect } from 'react';
import { useUiStore } from '../store';

/** Atajos globales de la paleta: Ctrl/Cmd+K siempre, '/' fuera de campos. */
export function useCommandHotkeys(): void {
  const setCommandOpen = useUiStore((state) => state.setCommandOpen);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(
        target?.isContentEditable ||
          target?.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]'),
      );
      const ctrlK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
      if (ctrlK || (event.key === '/' && !typing)) {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [setCommandOpen]);
}
