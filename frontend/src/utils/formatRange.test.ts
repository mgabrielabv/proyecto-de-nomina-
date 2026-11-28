import { describe, expect, it } from 'vitest';
import { formatPeriodDate, formatPeriodRange, formatPeriodTime } from './formatRange';

describe('formatPeriodRange', () => {
  it('muestra un solo mes cuando inicio y fin están dentro del mismo mes', () => {
    expect(formatPeriodRange('2026-12-07', '2026-12-13')).toBe('07 – 13 dic 2026');
  });

  it('repite el mes cuando el rango cruza de mes', () => {
    expect(formatPeriodRange('2026-11-28', '2026-12-04')).toBe('28 nov – 04 dic 2026');
  });

  it('repite el año cuando el rango cruza de año', () => {
    expect(formatPeriodRange('2026-12-28', '2027-01-04')).toBe('28 dic 2026 – 04 ene 2027');
  });

  it('acepta fechas del backend con hora UTC y no desplaza el día', () => {
    expect(formatPeriodRange('2026-12-07T04:00:00.000Z', '2026-12-13T04:00:00.000Z')).toBe(
      '07 – 13 dic 2026',
    );
  });

  it('devuelve una raya cuando falta alguna fecha', () => {
    expect(formatPeriodRange(null, '2026-12-13')).toBe('—');
  });
});

describe('formatPeriodDate y formatPeriodTime', () => {
  it('separan fecha y hora del procesamiento', () => {
    const fecha = '2026-11-20T23:52:00';
    expect(formatPeriodDate(fecha)).toBe('20 nov 2026');
    expect(formatPeriodTime(fecha)).toBe('23:52');
  });
});
