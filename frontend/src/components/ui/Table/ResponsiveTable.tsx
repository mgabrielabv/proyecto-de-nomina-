import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { isValidElement, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { tableContainerVariants, tableRowVariants } from '../../../animations/variants';
import { useLowEndDevice, useMediaQuery, useScrollShadows } from '../../../hooks';
import { cn } from '../../../utils';
import { EmptyState, type EmptyVariant } from '../EmptyState';

export type SortDirection = 'asc' | 'desc';

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  align?: 'left' | 'center' | 'right';
  sortValue?: (row: T) => string | number;
  hideOnMobile?: boolean;
  /** 1 siempre visible; 2 se oculta bajo 1280 px; 3 bajo 1440 px. */
  priority?: 1 | 2 | 3;
  nowrap?: boolean;
  /** Clase Tailwind de ancho, p. ej. 'w-[140px]'. */
  width?: string;
  /** Clase de ancho máximo, p. ej. 'max-w-[22ch]'; añade title. */
  truncate?: string;
  sticky?: 'left' | 'right';
  /** Desplazamiento de una columna fija derecha, p. ej. 'right-[104px]'. */
  stickyOffset?: string;
}

export interface ResponsiveTableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption: string;
  sortKey?: string;
  sortDirection?: SortDirection;
  onSort?: (key: string) => void;
  onRowClick?: (row: T) => void;
  selectedKeys?: string[];
  onToggleRow?: (key: string) => void;
  onToggleAll?: () => void;
  loading?: boolean;
  emptyMessage?: string;
  emptyTitle?: string;
  emptyAction?: ReactNode;
  emptyVariant?: EmptyVariant;
  maxHeight?: string;
  density?: 'comfortable' | 'compact';
}

const alignClasses = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
} as const;

/** Se usa en las pruebas para comprobar la prioridad sin montar media queries. */
export function filterColumnsByPriority<T>(
  columns: TableColumn<T>[],
  { atLeast1280, atLeast1440 }: { atLeast1280: boolean; atLeast1440: boolean },
): TableColumn<T>[] {
  return columns.filter(
    (column) =>
      (atLeast1280 || (column.priority ?? 1) === 1) &&
      (atLeast1440 || (column.priority ?? 1) !== 3),
  );
}

function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join(' ');
  if (isValidElement(node)) return nodeText((node.props as { children?: ReactNode }).children);
  return '';
}

function SkeletonRows({
  columns,
  rows = 6,
  padded,
  paused,
}: {
  columns: number;
  rows?: number;
  padded: string;
  paused: boolean;
}) {
  const widths = ['w-10', 'w-20', 'w-28', 'w-16', 'w-24', 'w-14', 'w-32'];
  return (
    <>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <tr key={`sk-${rowIndex}`}>
          {Array.from({ length: columns }, (_, colIndex) => {
            const lastRow = rowIndex === rows - 1;
            return (
              <td
                key={colIndex}
                className={cn(
                  'bg-surface',
                  padded,
                  !lastRow && 'border-b border-border',
                  lastRow && colIndex === 0 && 'rounded-bl-[var(--radius-card)]',
                  lastRow && colIndex === columns - 1 && 'rounded-br-[var(--radius-card)]',
                )}
              >
                <span
                  data-paused={paused}
                  className={cn(
                    'skeleton block h-4 rounded-md opacity-70',
                    widths[(rowIndex + colIndex) % widths.length],
                  )}
                />
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

export function ResponsiveTable<T>(props: ResponsiveTableProps<T>) {
  const {
    columns,
    rows,
    rowKey,
    caption,
    sortKey,
    sortDirection,
    onSort,
    onRowClick,
    selectedKeys,
    onToggleRow,
    onToggleAll,
    loading = false,
    emptyMessage = 'Sin resultados.',
    emptyTitle = 'Sin resultados',
    emptyAction,
    emptyVariant = 'tabla',
    maxHeight = 'calc(100dvh - var(--topbar-h) - 13rem)',
    density = 'compact',
  } = props;

  const scrollRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const lowEnd = useLowEndDevice();
  const [primeraCarga, setPrimeraCarga] = useState(true);
  const animar = primeraCarga && !reduce && !lowEnd;

  useEffect(() => {
    if (loading || rows.length === 0) return;
    const timer = window.setTimeout(() => setPrimeraCarga(false), 600);
    return () => window.clearTimeout(timer);
  }, [loading, rows.length]);

  const shadows = useScrollShadows(scrollRef);
  const atLeast1280 = useMediaQuery('(min-width: 1280px)');
  const atLeast1440 = useMediaQuery('(min-width: 1440px)');
  const visibleColumns = filterColumnsByPriority(columns, { atLeast1280, atLeast1440 });

  const selectable = Boolean(selectedKeys && onToggleRow);
  const allSelected = selectable && rows.length > 0 && rows.every((row) => selectedKeys?.includes(rowKey(row)));
  const someSelected = selectable && rows.some((row) => selectedKeys?.includes(rowKey(row)));
  const totalColumns = visibleColumns.length + (selectable ? 1 : 0);
  const padded = density === 'compact' ? 'px-4 py-2.5' : 'px-5 py-4';
  const thBase = cn(
    'sticky top-0 z-20 whitespace-nowrap bg-surface shadow-[0_1px_0_0_var(--color-border)]',
    padded,
    'text-[11.5px] font-semibold uppercase tracking-[0.06em] text-text-secondary',
  );

  const handleRowKey = (e: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (!onRowClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onRowClick(row);
    }
  };

  const stickyOf = (column: TableColumn<T>) =>
    column.sticky === 'left'
      ? 'sticky left-0 z-10'
      : column.sticky === 'right'
        ? cn('sticky z-10', column.stickyOffset ?? 'right-0')
        : '';

  const renderCell = (column: TableColumn<T>, row: T) => {
    const content = column.render(row);
    if (column.truncate) {
      return (
        <span className={cn('block truncate', column.truncate)} title={nodeText(content)}>
          {content}
        </span>
      );
    }
    return content;
  };

  const mobileColumns = columns.filter((column) => !column.hideOnMobile);
  const priorityColumns = mobileColumns.filter((column) => column.priority === 1);
  const leadColumns = (priorityColumns.length > 0 ? priorityColumns : mobileColumns).slice(0, 4);
  const restColumns = mobileColumns.filter((column) => !leadColumns.includes(column));

  return (
    <div
      className="glass-card--flat relative overflow-hidden"
      data-shadow-left={shadows.left}
      data-shadow-right={shadows.right}
    >
      <div ref={scrollRef} className="table-scroll hidden overflow-auto md:block" style={{ maxHeight }}>
        <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className={cn(thBase, 'z-30 w-12 rounded-tl-[var(--radius-card)]')}>
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todas las filas"
                    checked={allSelected}
                    ref={(node) => {
                      if (node) node.indeterminate = !allSelected && someSelected;
                    }}
                    onChange={onToggleAll}
                    className="h-4 w-4 rounded border-border-strong accent-[var(--color-accent)]"
                  />
                </th>
              )}
              {visibleColumns.map((column, colIndex) => {
                const active = sortKey === column.key;
                const isFirst = !selectable && colIndex === 0;
                const isLast = colIndex === visibleColumns.length - 1;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className={cn(
                      thBase,
                      alignClasses[column.align ?? 'left'],
                      column.width,
                      column.sticky && 'z-30',
                      stickyOf(column),
                      isFirst && 'rounded-tl-[var(--radius-card)]',
                      isLast && 'rounded-tr-[var(--radius-card)]',
                    )}
                  >
                    {onSort && column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => onSort(column.key)}
                        className="inline-flex items-center gap-1.5 rounded transition-colors duration-150 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        {column.header}
                        <span
                          className={cn(
                            'inline-flex transition-transform duration-200',
                            active && sortDirection === 'asc' ? 'rotate-0' : active ? 'rotate-180' : 'opacity-30',
                          )}
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                        </span>
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <motion.tbody
            variants={tableContainerVariants}
            initial={animar ? 'hidden' : false}
            animate={animar ? 'show' : undefined}
          >
            {loading ? (
              <SkeletonRows columns={totalColumns} padded={padded} paused={!animar} />
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={totalColumns} className="rounded-b-[var(--radius-card)] bg-surface p-0">
                  <EmptyState
                    title={emptyTitle}
                    description={emptyMessage}
                    action={emptyAction}
                    variant={emptyVariant}
                  />
                </td>
              </tr>
            ) : (
              <AnimatePresence initial={false}>
                {rows.map((row, index) => {
                  const key = rowKey(row);
                  const selected = selectedKeys?.includes(key) ?? false;
                  const lastRow = index === rows.length - 1;
                  return (
                    <motion.tr
                      key={key}
                      variants={animar && index < 12 ? tableRowVariants : undefined}
                      initial={animar && index < 12 ? 'hidden' : false}
                      animate={animar && index < 12 ? 'show' : undefined}
                      exit="exit"
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      onKeyDown={(e) => handleRowKey(e, row)}
                      tabIndex={onRowClick ? 0 : undefined}
                      className={cn(
                        'group transition-colors duration-150',
                        onRowClick && 'cursor-pointer focus-visible:outline-none',
                        selected && 'bg-spot',
                      )}
                    >
                      {selectable && (
                        <td
                          className={cn(
                            'bg-surface',
                            padded,
                            !lastRow && 'border-b border-border',
                            lastRow && 'rounded-bl-[var(--radius-card)]',
                            onRowClick ? 'group-hover:bg-spot group-focus-visible:bg-spot' : 'group-hover:bg-spot/60',
                            selected && 'bg-spot',
                          )}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar fila ${key}`}
                            checked={selected}
                            onChange={() => onToggleRow?.(key)}
                            className="h-4 w-4 rounded border-border-strong accent-[var(--color-accent)]"
                          />
                        </td>
                      )}
                      {visibleColumns.map((column, colIndex) => {
                        const isLastCol = colIndex === visibleColumns.length - 1;
                        const isFirstCol = !selectable && colIndex === 0;
                        return (
                          <td
                            key={column.key}
                            className={cn(
                              'bg-surface align-middle text-text-secondary',
                              padded,
                              alignClasses[column.align ?? 'left'],
                              column.width,
                              stickyOf(column),
                              column.nowrap && 'whitespace-nowrap tabular-nums',
                              !lastRow && 'border-b border-border',
                              lastRow && isFirstCol && 'rounded-bl-[var(--radius-card)]',
                              lastRow && isLastCol && 'rounded-br-[var(--radius-card)]',
                              onRowClick ? 'group-hover:bg-spot group-focus-visible:bg-spot' : 'group-hover:bg-spot/60',
                              selected && 'bg-spot',
                            )}
                          >
                            {renderCell(column, row)}
                          </td>
                        );
                      })}
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            )}
          </motion.tbody>
        </table>
      </div>

      <div className="md:hidden">
        {loading ? (
          <ul className="divide-y divide-border">
            {Array.from({ length: 3 }, (_, index) => (
              <li key={index} className="space-y-2.5 p-5">
                {Array.from({ length: 3 }, (_, inner) => (
                  <span key={inner} className="block h-4 rounded-md bg-surface-soft opacity-70" />
                ))}
              </li>
            ))}
          </ul>
        ) : rows.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyMessage} action={emptyAction} />
        ) : (
          <motion.ul variants={tableContainerVariants} initial="hidden" animate="show" className="divide-y divide-border">
            <AnimatePresence initial={false}>
              {rows.map((row) => {
                const key = rowKey(row);
                return (
                  <motion.li
                    key={key}
                    variants={tableRowVariants}
                    exit="exit"
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn('space-y-2.5 p-4', onRowClick && 'cursor-pointer active:bg-spot')}
                  >
                    {leadColumns.length > 0 && (
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-lg bg-surface-soft p-2.5">
                        {leadColumns.map((column) => (
                          <div key={column.key} className="flex min-w-0 items-baseline justify-between gap-2">
                            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                              {column.header}
                            </span>
                            <span className="truncate text-right text-xs font-medium text-text">
                              {column.render(row)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {restColumns.map((column) => (
                      <div key={column.key} className="flex items-baseline justify-between gap-4">
                        <span className="shrink-0 text-xs font-medium uppercase tracking-wider text-text-muted">
                          {column.header}
                        </span>
                        <span className="truncate text-right text-sm text-text">{column.render(row)}</span>
                      </div>
                    ))}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </div>
    </div>
  );
}
