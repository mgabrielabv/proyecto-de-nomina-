import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Search, type LucideIcon } from 'lucide-react';
import { DURATION, EASE } from '../../../constants';
import { useFocusTrap, useLowEndDevice } from '../../../hooks';
import { useMenuStore, useUiStore } from '../../../store';
import { cn } from '../../../utils';
import { ScrollArea } from '../../ui/ScrollArea';

const RECENTS_KEY = 'onyx:cmd:recent';
const MAX_RECENTS = 5;

export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

function readRecents(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function saveRecents(paths: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENTS_KEY, JSON.stringify(paths));
  } catch {
    // Sin persistencia la lista vive solo en memoria.
  }
}

interface PaletteEntry {
  key: string;
  label: string;
  groupLabel: string;
  path: string;
  icon: LucideIcon;
  recent?: boolean;
}

function highlight(label: string, query: string): ReactNode {
  const needle = normalizeSearch(query.trim());
  if (!needle) return label;
  const index = normalizeSearch(label).indexOf(needle);
  if (index < 0) return label;
  return (
    <>
      {label.slice(0, index)}
      <span className="font-semibold text-text">{label.slice(index, index + needle.length)}</span>
      {label.slice(index + needle.length)}
    </>
  );
}

export function CommandPalette() {
  const open = useUiStore((state) => state.commandOpen);
  const setOpen = useUiStore((state) => state.setCommandOpen);
  const groups = useMenuStore((state) => state.groups);
  const navigate = useNavigate();
  const reduce = useReducedMotion() ?? false;
  const lowEnd = useLowEndDevice();
  const simple = reduce || lowEnd;
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recents, setRecents] = useState<string[]>(readRecents);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useFocusTrap(containerRef, open);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const all: PaletteEntry[] = groups.flatMap((group) =>
      group.items.map((item) => ({
        key: item.path,
        label: item.label,
        groupLabel: group.label,
        path: item.path,
        icon: item.icon,
      })),
    );
    const needle = normalizeSearch(query.trim());
    const matches = needle
      ? all.filter(
          (entry) =>
            normalizeSearch(entry.label).includes(needle) ||
            normalizeSearch(entry.groupLabel).includes(needle),
        )
      : [
          ...recents
            .slice(0, MAX_RECENTS)
            .map((path) => all.find((entry) => entry.path === path))
            .filter((entry): entry is PaletteEntry => Boolean(entry))
            .map((entry) => ({ ...entry, recent: true })),
          ...all.filter((entry) => !recents.includes(entry.path)),
        ];
    const seen = new Set<string>();
    return matches.filter((entry) => {
      if (seen.has(entry.path)) return false;
      seen.add(entry.path);
      return true;
    });
  }, [groups, query, recents]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const choose = (entry: PaletteEntry | undefined) => {
    if (!entry) return;
    const next = [entry.path, ...recents.filter((path) => path !== entry.path)].slice(0, MAX_RECENTS);
    setRecents(next);
    saveRecents(next);
    setOpen(false);
    navigate(entry.path);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (entries.length === 0) return;
    event.preventDefault();
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const next = (activeIndex + delta + entries.length) % entries.length;
    setActiveIndex(next);
    listRef.current?.querySelector<HTMLElement>(`#cmd-option-${next}`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]"
          initial={simple ? { opacity: 0 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: simple ? DURATION.instant : DURATION.fast }}
        >
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <motion.div
            ref={containerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Buscar pantallas"
            onKeyDown={handleKeyDown}
            initial={simple ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
            animate={simple ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={simple ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
            transition={{ duration: simple ? DURATION.instant : 0.15, ease: EASE.out }}
            className="menu-surface relative flex max-h-[70vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-surface-raised shadow-popover"
          >
            <div className="flex items-center gap-3 border-b border-border px-4">
              <Search className="h-[18px] w-[18px] shrink-0 text-text-muted" aria-hidden />
              <input
                role="combobox"
                aria-expanded="true"
                aria-controls="cmd-list"
                aria-activedescendant={entries.length > 0 ? `cmd-option-${activeIndex}` : undefined}
                aria-label="Buscar pantallas"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    choose(entries[activeIndex]);
                  }
                }}
                placeholder="Buscar pantallas…"
                className="h-14 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
              />
              <kbd className="shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] text-text-muted">Esc</kbd>
            </div>

            <ScrollArea axis="y" className="min-h-0 flex-1">
              <div
                ref={listRef}
                id="cmd-list"
                role="listbox"
                aria-label="Pantallas"
                className="p-2"
              >
                {entries.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-text-muted">
                    No hay pantallas que coincidan con “{query}”.
                  </p>
                ) : (
                  entries.map((entry, index) => {
                    const Icon = entry.icon;
                    return (
                      <motion.div
                        key={entry.path}
                        id={`cmd-option-${index}`}
                        role="option"
                        aria-selected={index === activeIndex}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => choose(entry)}
                        initial={simple ? { opacity: 0 } : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: simple ? DURATION.instant : 0.15, delay: simple ? 0 : index * 0.015 }}
                        className={cn(
                          'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-text-secondary',
                          index === activeIndex && 'bg-surface-soft text-text',
                        )}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{highlight(entry.label, query)}</span>
                        <span className="shrink-0 text-xs text-text-muted">{entry.groupLabel}</span>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
