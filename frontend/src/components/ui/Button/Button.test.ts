import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';
import { IconButton } from './IconButton';

const render = (element: ReactElement) => renderToStaticMarkup(element);

describe('Button', () => {
  it('usa una superficie sólida por variante y la misma altura', () => {
    const primary = render(createElement(Button, null, 'Guardar'));
    const secondary = render(createElement(Button, { variant: 'secondary' }, 'Cancelar'));
    const danger = render(createElement(Button, { variant: 'danger' }, 'Eliminar'));
    expect(primary).toContain('bg-accent');
    expect(primary).toContain('h-11');
    expect(secondary).toContain('border-border');
    expect(secondary).toContain('bg-surface-soft');
    expect(secondary).toContain('h-11');
    expect(danger).toContain('bg-error-soft');
    expect(danger).toContain('text-error');
  });

  it('ofrece tamaños compactos sin introducir transparencias', () => {
    const xs = render(createElement(Button, { size: 'xs', variant: 'secondary' }, 'Ver'));
    const sm = render(createElement(Button, { size: 'sm' }, 'Abrir'));
    expect(xs).toContain('h-8');
    expect(sm).toContain('h-9');
    for (const html of [xs, sm]) {
      expect(html).not.toContain('bg-white/');
      expect(html).not.toContain('bg-black/');
    }
  });
});

describe('IconButton', () => {
  it('es cuadrado y siempre lleva texto accesible', () => {
    const html = render(createElement(IconButton, { label: 'Quitar línea', icon: createElement('span') }));
    expect(html).toContain('aria-label="Quitar línea"');
    expect(html).toContain('title="Quitar línea"');
    expect(html).toContain('h-9');
    expect(html).toContain('w-9');
  });
});
