import { format, isValid, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

/**
 * Los campos DATE del backend llegan como `YYYY-MM-DDT04:00:00.000Z`
 * (medianoche local). Recortar a `YYYY-MM-DD` evita que el día cambie según
 * la zona horaria del navegador.
 */
function fechaDelDia(value?: string | null): Date | null {
  if (!value) return null;
  const fecha = parseISO(value.slice(0, 10));
  return isValid(fecha) ? fecha : null;
}

function fechaExacta(value?: string | null): Date | null {
  if (!value) return null;
  const fecha = parseISO(value);
  return isValid(fecha) ? fecha : null;
}

function mesSinPunto(fecha: Date, patron: string): string {
  return format(fecha, patron, { locale: es }).replace(/\./g, '');
}

/** `07 – 13 dic 2026`, `28 nov – 04 dic 2026` o `28 dic 2026 – 04 ene 2027`. */
export function formatPeriodRange(inicio?: string | null, fin?: string | null): string {
  const desde = fechaDelDia(inicio);
  const hasta = fechaDelDia(fin);
  if (!desde || !hasta) return '—';

  if (desde.getFullYear() === hasta.getFullYear() && desde.getMonth() === hasta.getMonth()) {
    return `${mesSinPunto(desde, 'dd')} – ${mesSinPunto(hasta, 'dd MMM yyyy')}`;
  }
  if (desde.getFullYear() === hasta.getFullYear()) {
    return `${mesSinPunto(desde, 'dd MMM')} – ${mesSinPunto(hasta, 'dd MMM yyyy')}`;
  }
  return `${mesSinPunto(desde, 'dd MMM yyyy')} – ${mesSinPunto(hasta, 'dd MMM yyyy')}`;
}

/** Línea 1 de "Procesado": `20 nov 2026`. */
export function formatPeriodDate(value?: string | null): string {
  const fecha = fechaExacta(value);
  return fecha ? mesSinPunto(fecha, 'dd MMM yyyy') : '—';
}

/** Línea 2 de "Procesado": `23:52`. */
export function formatPeriodTime(value?: string | null): string {
  const fecha = fechaExacta(value);
  return fecha ? format(fecha, 'HH:mm') : '';
}

/** Descripción legible del período: `Semana 2 de diciembre 2026`. */
export function formatPeriodDescription(
  descripcion: string | null | undefined,
  inicio?: string | null,
  fin?: string | null,
): string {
  if (descripcion?.trim()) return descripcion.trim();
  const rango = formatPeriodRange(inicio, fin);
  return rango === '—' ? '—' : `Período ${rango}`;
}
