import { describe, expect, it } from 'vitest';
import type { CorreoResumen } from '../types/correo';
import { normalizarFiltros, progresoCorreos } from './correoService';

describe('normalizarFiltros', () => {
  it('rellena los valores que el BO espera', () => {
    expect(normalizarFiltros()).toEqual({
      tipo: null,
      estado: null,
      periodoId: null,
      personaId: null,
      busqueda: '',
      limite: 20,
      offset: 0,
    });
  });

  it('recorta límites y búsqueda antes de llamar al servidor', () => {
    const filtros = normalizarFiltros({ limite: 500, offset: -3, busqueda: '  ana  ' });
    expect(filtros.limite).toBe(100);
    expect(filtros.offset).toBe(0);
    expect(filtros.busqueda).toBe('ana');
  });
});

describe('progresoCorreos', () => {
  const resumen = (
    totales: CorreoResumen['totales'],
  ): CorreoResumen => ({ totales, porPeriodo: [] });

  it('devuelve 1 cuando no hay correos pendientes', () => {
    expect(progresoCorreos(null)).toBe(0);
    expect(
      progresoCorreos(resumen({ PENDIENTE: 0, ENVIANDO: 0, ENVIADO: 0, FALLIDO: 0 })),
    ).toBe(1);
  });

  it('cuenta fallidos como trabajo terminado', () => {
    expect(
      progresoCorreos(resumen({ PENDIENTE: 1, ENVIANDO: 1, ENVIADO: 1, FALLIDO: 1 })),
    ).toBe(0.5);
  });
});
