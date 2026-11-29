import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PeriodTimeline } from './PeriodTimeline';

const html = (estado: 'BORRADOR' | 'PROCESADO' | 'PAGADO') =>
  renderToStaticMarkup(<PeriodTimeline estado={estado} fechaProceso="29/11/2026" />);

describe('PeriodTimeline', () => {
  it('muestra las tres etapas del período', () => {
    const marca = html('BORRADOR');
    expect(marca).toContain('Avance del período');
    expect(marca).toContain('Borrador');
    expect(marca).toContain('Procesado');
    expect(marca).toContain('Pagado');
  });

  it('marca como cursadas solo las etapas anteriores al estado actual', () => {
    const marca = html('PAGADO');
    const puntos = marca.match(/rounded-full border text-xs font-semibold[^"]*/g) ?? [];
    expect(puntos).toHaveLength(3);
    expect(puntos[0]).toContain('bg-accent');
    expect(puntos[1]).toContain('bg-accent');
    expect(puntos[2]).toContain('bg-surface');
    expect(puntos[2]).not.toContain('bg-accent');
  });

  it('anuncia el estado actual y muestra la fecha de procesamiento', () => {
    const marca = html('PROCESADO');
    expect(marca).toContain('Estado actual: Procesado.');
    expect(marca).toContain('29/11/2026');
  });

  it('no usa transparencias ni desenfoque', () => {
    const marca = html('PROCESADO');
    expect(marca).not.toContain('blur');
    expect(marca).not.toContain('bg-transparent');
    expect(marca).not.toContain('opacity-');
  });
});
