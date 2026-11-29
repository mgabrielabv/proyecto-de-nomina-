import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { filterColumnsByPriority, ResponsiveTable, type TableColumn } from './ResponsiveTable';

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

describe('ResponsiveTable en modo fixedLayout', () => {
  type Fila = { id: string };
  const fijas: TableColumn<Fila>[] = [
    { key: 'a', header: 'A', render: () => null, widthPx: 264 },
    { key: 'b', header: 'Acciones', headerSrOnly: true, render: () => null, widthPx: 64 },
  ];
  const marcado = () => renderToStaticMarkup(
    createElement(ResponsiveTable<Fila>, {
      columns: fijas,
      rows: [{ id: '1' }],
      rowKey: (row: Fila) => row.id,
      caption: 'Prueba',
      fixedLayout: true,
    }),
  );

  it('usa width 100% y la suma de anchos como min-width', () => {
    const html = marcado();
    expect(html).toContain('width:100%');
    expect(html).toContain('min-width:328px');
    expect(html).not.toContain('min-w-[1120px]');
    expect(html).toContain('table-fixed');
  });

  it('oculta la cabecera de acciones solo visualmente', () => {
    expect(marcado()).toContain('<span class="sr-only">Acciones</span>');
  });
});
