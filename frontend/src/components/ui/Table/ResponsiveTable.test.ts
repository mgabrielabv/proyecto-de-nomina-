import { describe, expect, it } from 'vitest';
import { filterColumnsByPriority, type TableColumn } from './ResponsiveTable';

const columns: TableColumn<{ id: string }>[] = [
  { key: 'a', header: 'A', render: () => null, priority: 1 },
  { key: 'b', header: 'B', render: () => null, priority: 2 },
  { key: 'c', header: 'C', render: () => null, priority: 3 },
  { key: 'd', header: 'D', render: () => null },
];

describe('filterColumnsByPriority', () => {
  it('mantiene solo las columnas esenciales bajo 1280 px', () => {
    const keys = filterColumnsByPriority(columns, { atLeast1280: false, atLeast1440: false }).map(
      (c) => c.key,
    );
    expect(keys).toEqual(['a', 'd']);
  });

  it('recupera las columnas de prioridad 2 a partir de 1280 px', () => {
    const keys = filterColumnsByPriority(columns, { atLeast1280: true, atLeast1440: false }).map(
      (c) => c.key,
    );
    expect(keys).toEqual(['a', 'b', 'd']);
  });

  it('muestra todas las columnas a partir de 1440 px', () => {
    const keys = filterColumnsByPriority(columns, { atLeast1280: true, atLeast1440: true }).map(
      (c) => c.key,
    );
    expect(keys).toEqual(['a', 'b', 'c', 'd']);
  });
});
