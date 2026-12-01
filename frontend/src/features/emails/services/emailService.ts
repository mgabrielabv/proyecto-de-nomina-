import { execute } from '../../auth/services/apiClient';
import type {
  EmailEncolado,
  EmailEstadoServicio,
  EmailFiltros,
  EmailListado,
  EmailProcesamiento,
  EmailReenviado,
  EmailResumen,
  EmailVistaPrevia,
  PlantillaEmail,
} from '../types/email';

const SUBSISTEMA = 'Payroll';
const CLASE = 'Email';

// El backend rechaza límites fuera de 1..100 y offsets negativos. Recortar
// aquí evita que un valor de la UI se convierta en un 400 del servidor.
export const normalizarFiltros = (filtros: EmailFiltros = {}) => {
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
// email, así que el total de la cola es la única medida honesta.
export const progresoEmails = (resumen: EmailResumen | null): number => {
  if (!resumen) return 0;
  const { PENDIENTE, ENVIANDO, ENVIADO, FALLIDO } = resumen.totales;
  const total = PENDIENTE + ENVIANDO + ENVIADO + FALLIDO;
  if (total === 0) return 1;
  return Math.min(1, Math.max(0, (ENVIADO + FALLIDO) / total));
};

export const EmailService = {
  listar: (filtros: EmailFiltros = {}) =>
    execute<EmailListado>(SUBSISTEMA, CLASE, 'listar', [normalizarFiltros(filtros)]),

  estado: () => execute<EmailEstadoServicio>(SUBSISTEMA, CLASE, 'estado'),

  resumen: (periodoId: string | null = null) =>
    execute<EmailResumen>(SUBSISTEMA, CLASE, 'resumen', [{ periodoId }]),

  procesar: (params: { periodoId?: string | null; ids?: string[] | null } = {}) =>
    execute<EmailProcesamiento>(SUBSISTEMA, CLASE, 'procesar', [
      { periodoId: params.periodoId ?? null, ids: params.ids ?? null },
    ]),

  reenviar: (emailId: string) =>
    execute<EmailReenviado>(SUBSISTEMA, CLASE, 'reenviar', [emailId]),

  plantillas: () => execute<PlantillaEmail[]>(SUBSISTEMA, CLASE, 'plantillas'),

  vistaPrevia: (clave: string, datos: Record<string, string> = {}) =>
    execute<EmailVistaPrevia>(SUBSISTEMA, CLASE, 'vistaPrevia', [clave, datos]),

  actualizarEmail: (personaId: string, email: string) =>
    execute<{ persona: { id: string; email: string } }>(
      SUBSISTEMA,
      CLASE,
      'actualizarEmail',
      [personaId, email],
    ),

  enviarEmailDespido: (despidoId: string, nota: string | null = null) =>
    execute<EmailEncolado>(SUBSISTEMA, CLASE, 'enviarEmailDespido', [
      despidoId,
      nota,
    ]),
};
