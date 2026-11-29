import { execute } from '../../auth/services/apiClient';
import type {
  CorreoEncolado,
  CorreoEstadoServicio,
  CorreoFiltros,
  CorreoListado,
  CorreoProcesamiento,
  CorreoReenviado,
  CorreoResumen,
  CorreoVistaPrevia,
  PlantillaCorreo,
} from '../types/correo';

const SUBSISTEMA = 'Payroll';
const CLASE = 'Correo';

// El backend rechaza límites fuera de 1..100 y offsets negativos. Recortar
// aquí evita que un valor de la UI se convierta en un 400 del servidor.
export const normalizarFiltros = (filtros: CorreoFiltros = {}) => {
  const limite = Number(filtros.limite ?? 20);
  const offset = Number(filtros.offset ?? 0);
  return {
    tipo: filtros.tipo ?? null,
    estado: filtros.estado ?? null,
    periodoId: filtros.periodoId ?? null,
    personaId: filtros.personaId ?? null,
    busqueda: String(filtros.busqueda ?? '').trim().slice(0, 120),
    limite: Number.isFinite(limite)
      ? Math.min(100, Math.max(1, Math.trunc(limite)))
      : 20,
    offset: Number.isFinite(offset) ? Math.max(0, Math.trunc(offset)) : 0,
  };
};

// Proporción 0..1 para la barra de progreso; el worker no informa avance por
// correo, así que el total de la cola es la única medida honesta.
export const progresoCorreos = (resumen: CorreoResumen | null): number => {
  if (!resumen) return 0;
  const { PENDIENTE, ENVIANDO, ENVIADO, FALLIDO } = resumen.totales;
  const total = PENDIENTE + ENVIANDO + ENVIADO + FALLIDO;
  if (total === 0) return 1;
  return Math.min(1, Math.max(0, (ENVIADO + FALLIDO) / total));
};

export const CorreoService = {
  listar: (filtros: CorreoFiltros = {}) =>
    execute<CorreoListado>(SUBSISTEMA, CLASE, 'listar', [normalizarFiltros(filtros)]),

  estado: () => execute<CorreoEstadoServicio>(SUBSISTEMA, CLASE, 'estado'),

  resumen: (periodoId: string | null = null) =>
    execute<CorreoResumen>(SUBSISTEMA, CLASE, 'resumen', [{ periodoId }]),

  procesar: (params: { periodoId?: string | null; ids?: string[] | null } = {}) =>
    execute<CorreoProcesamiento>(SUBSISTEMA, CLASE, 'procesar', [
      { periodoId: params.periodoId ?? null, ids: params.ids ?? null },
    ]),

  reenviar: (correoId: string) =>
    execute<CorreoReenviado>(SUBSISTEMA, CLASE, 'reenviar', [correoId]),

  plantillas: () => execute<PlantillaCorreo[]>(SUBSISTEMA, CLASE, 'plantillas'),

  vistaPrevia: (clave: string, datos: Record<string, string> = {}) =>
    execute<CorreoVistaPrevia>(SUBSISTEMA, CLASE, 'vistaPrevia', [clave, datos]),

  actualizarEmail: (personaId: string, email: string) =>
    execute<{ persona: { id: string; email: string } }>(
      SUBSISTEMA,
      CLASE,
      'actualizarEmail',
      [personaId, email],
    ),

  enviarCorreoDespido: (despidoId: string, nota: string | null = null) =>
    execute<CorreoEncolado>(SUBSISTEMA, CLASE, 'enviarCorreoDespido', [
      despidoId,
      nota,
    ]),
};
