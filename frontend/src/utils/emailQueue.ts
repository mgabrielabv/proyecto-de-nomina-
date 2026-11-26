/**
 * El backend encola correos después de pagar una nómina o cerrar un contrato.
 * Los campos pueden faltar en respuestas antiguas: solo avisamos cuando hay
 * evidencia explícita de correos encolados.
 */
export function mensajeCorreosEnCola(encolados?: number, omitidos?: number): string | null {
  const total = Number.isFinite(encolados) ? Number(encolados) : 0;
  if (total <= 0) return null;

  const base = `${total} ${total === 1 ? 'correo en cola' : 'correos en cola'}`;
  const sinCorreo = Number.isFinite(omitidos) ? Number(omitidos) : 0;
  if (sinCorreo <= 0) return base;
  return `${base} · ${sinCorreo} ${sinCorreo === 1 ? 'omitido' : 'omitidos'} por falta de correo`;
}

export function mensajeCorreoEnCola(correoEncolado?: boolean): string | null {
  return correoEncolado === true ? '1 correo en cola' : null;
}
