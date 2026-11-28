import { describe, expect, it } from 'vitest';
import { pickDefaultPeriod } from './periods';

const periodos = [
  { id: 'antiguo', estado: 'PAGADO', fecha_inicio: '2026-01-01' },
  { id: 'abierto', estado: 'BORRADOR', fecha_inicio: '2026-02-01' },
  { id: 'reciente', estado: 'PROCESADO', fecha_inicio: '2026-03-01' },
];

describe('pickDefaultPeriod', () => {
  it('prefiere el último borrador', () => {
    expect(pickDefaultPeriod(periodos)?.id).toBe('abierto');
  });

  it('cae al más reciente cuando no hay borradores', () => {
    expect(pickDefaultPeriod(periodos.filter((p) => p.estado !== 'BORRADOR'))?.id).toBe('reciente');
  });

  it('devuelve null sin períodos', () => {
    expect(pickDefaultPeriod([])).toBeNull();
  });
});
