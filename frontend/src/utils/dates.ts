/** Fecha corta legible: `04-ene-2026\u2009·\u200908:30`. */
export function formatFechaCorta(value?: string | null, withTime = true): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  const year = date.getFullYear();
  const base = `${day}-${month}-${year}`;
  if (!withTime) return base;
  const time = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return `${base}\u2009·\u2009${time}`;
}
