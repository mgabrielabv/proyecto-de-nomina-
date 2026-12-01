import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { dropdownVariants, errorMessageVariants } from '../../../animations/variants';
import { cn } from '../../../utils';
import { ScrollArea } from '../ScrollArea';
import { Tooltip } from '../Tooltip';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  name: string;
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  error?: string | null;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Control de una sola línea para barras de filtro (sin etiqueta flotante interna). */
  compact?: boolean;
  /** Muestra el texto completo al pasar sobre etiquetas truncadas. */
  showTooltips?: boolean;
}

const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function Select(props: SelectProps) {
  const { name, label, value, options, onChange, error, placeholder = 'Selecciona una opción', disabled, className, compact = false, showTooltips = false } = props;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const typeBufferRef = useRef('');
  const typeTimerRef = useRef<number | null>(null);
  const listId = `${name}-listbox`;
  const errorId = `${name}-select-error`;
  const labelId = `${name}-select-label`;

  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const index = options.findIndex((option) => option.value === value);
    setActiveIndex(index >= 0 ? index : 0);
  }, [open, options, value]);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    return () => document.removeEventListener('mousedown', handlePointer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = optionRefs.current[activeIndex];
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  useEffect(() => () => {
    if (typeTimerRef.current) window.clearTimeout(typeTimerRef.current);
  }, []);

  const commit = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
  };

  const handleTypeAhead = (key: string) => {
    if (key.length !== 1) return;
    const char = key;
    if (typeTimerRef.current) window.clearTimeout(typeTimerRef.current);
    typeBufferRef.current = `${typeBufferRef.current}${char}`;
    typeTimerRef.current = window.setTimeout(() => {
      typeBufferRef.current = '';
      typeTimerRef.current = null;
    }, 500);
    const query = normalize(typeBufferRef.current);
    if (!query) return;
    const start = open ? activeIndex + 1 : Math.max(options.findIndex((o) => o.value === value), 0);
    const ordered = [...options.slice(start), ...options.slice(0, start)];
    const found = ordered.findIndex((o) => normalize(o.label).startsWith(query));
    if (found >= 0) {
      const idx = (start + found) % options.length;
      if (!open) setOpen(true);
      setActiveIndex(idx);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((current) => {
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        return (current + delta + options.length) % options.length;
      });
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) commit(activeIndex);
      else setOpen(true);
      return;
    }
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      handleTypeAhead(event.key);
    }
  };

  return (
    <div className={cn('relative', className)} ref={rootRef}>
      <motion.button
        type="button"
        id={`${name}-select`}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={handleKeyDown}
        whileTap={{ scale: 0.995 }}
        className={cn(
          'flex w-full items-center justify-between gap-3 rounded-xl border text-left transition-[border-color,box-shadow] duration-150 focus-visible:outline-none',
          compact ? 'h-10 bg-surface px-3' : 'h-14 bg-[var(--color-surface-soft)] px-4',
          error
            ? 'border-[var(--color-error)] focus-within:shadow-[0_0_0_3px_var(--color-error-soft)]'
            : 'border-border focus-within:border-[var(--color-accent)] focus-within:shadow-[0_0_0_3px_var(--color-focus-ring)]',
          open && !error && 'border-[var(--color-accent)] shadow-[0_0_0_3px_var(--color-focus-ring)]',
          disabled && 'cursor-default opacity-60',
        )}
      >
        {compact ? (
          <>
            <span id={labelId} className="sr-only">{label}</span>
            {showTooltips && selected ? (
              <Tooltip content={selected.label}>
                <span className="min-w-0 flex-1 truncate text-sm text-text">{selected.label}</span>
              </Tooltip>
            ) : (
              <span className={cn('min-w-0 flex-1 truncate text-sm', selected ? 'text-text' : 'text-text-muted')}>
                {selected?.label ?? placeholder}
              </span>
            )}
          </>
        ) : (
          <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
            <span
              id={labelId}
              className={cn(
                'text-[11px] font-medium uppercase tracking-wider transition-colors duration-200',
                selected || open ? 'text-text-secondary' : 'text-text-muted',
              )}
            >
              {label}
            </span>
            {showTooltips && selected ? (
              <Tooltip content={selected.label}>
                <span className="w-full min-w-0 truncate text-[15px] text-text">{selected.label}</span>
              </Tooltip>
            ) : (
              <span className={cn('w-full min-w-0 truncate text-[15px]', selected ? 'text-text' : 'text-text-muted')}>
                {selected?.label ?? placeholder}
              </span>
            )}
          </span>
        )}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.15 }} className="text-text-muted">
          <ChevronDown className="h-4 w-4" aria-hidden />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            variants={dropdownVariants}
            initial="hidden"
            animate="show"
            exit="exit"
            className="menu-surface absolute left-0 right-0 top-[calc(100%+6px)] z-40 origin-top overflow-hidden rounded-xl border border-border bg-surface shadow-popover"
          >
            <ScrollArea axis="y" className="max-h-64">
              <ul ref={listRef} id={listId} role="listbox" aria-labelledby={labelId} className="p-1.5">
                {options.map((option, index) => {
                  const isSelected = option.value === value;
                  const isActive = index === activeIndex;
                  return (
                    <li key={option.value} role="option" aria-selected={isSelected}>
                      <button
                        ref={(el) => {
                          optionRefs.current[index] = el;
                        }}
                        type="button"
                        tabIndex={-1}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => commit(index)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors duration-[120ms]',
                          isActive
                            ? 'bg-[var(--color-spot)] text-text'
                            : 'text-text-secondary hover:bg-[var(--color-hover)] hover:text-text',
                        )}
                      >
                        {showTooltips ? (
                          <Tooltip content={option.label}>
                            <span className="min-w-0 flex-1 truncate">{option.label}</span>
                          </Tooltip>
                        ) : (
                          <span className="min-w-0 flex-1 truncate">{option.label}</span>
                        )}
                        {isSelected && <Check className="h-4 w-4 shrink-0 text-text" aria-hidden />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            key={error}
            id={errorId}
            role="alert"
            variants={errorMessageVariants}
            initial="hidden"
            animate="show"
            exit="exit"
            className="overflow-hidden text-xs text-error"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
