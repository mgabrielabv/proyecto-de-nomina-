import { describe, expect, it } from 'vitest';
import { pageVariants } from './page';
import { errorMessageVariants } from './error';
import { accordionVariants } from './tabs';
import { progressBarVariants } from './skeleton';
import { rowHoverVariants } from './table';

const estados = (variants: Record<string, unknown>) => Object.values(variants);

describe('variantes de animación', () => {
  it('no anima filter en el cambio de página', () => {
    expect(JSON.stringify(pageVariants)).not.toContain('blur');
    expect(JSON.stringify(pageVariants)).not.toContain('filter');
  });

  it('solo anima transform y opacity en errores y acordeones', () => {
    for (const variants of [errorMessageVariants, accordionVariants]) {
      for (const estado of estados(variants as Record<string, unknown>)) {
        if (typeof estado !== 'object' || estado === null) continue;
        const claves = Object.keys(estado).filter((clave) => clave !== 'transition');
        expect(claves.every((clave) => ['opacity', 'x', 'y', 'scale', 'rotate'].includes(clave))).toBe(true);
      }
    }
  });

  it('la barra de progreso usa transform en vez de ancho', () => {
    expect(JSON.stringify(progressBarVariants)).toContain('scaleX');
    expect(JSON.stringify(progressBarVariants)).not.toContain('"width"');
  });

  it('el hover de filas no anima color de fondo', () => {
    expect(JSON.stringify(rowHoverVariants)).not.toContain('backgroundColor');
  });
});
