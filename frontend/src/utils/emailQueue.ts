/**
 * El backend encola emails después de pagar una nómina o cerrar un contrato.
 * Los campos pueden faltar en respuestas antiguas: solo avisamos cuando hay
 * evidencia explícita de emails encolados.
 */
export function mensajeEmailsEnCola(encolados?: number, omitidos?: number): string | null {
  const total = Number.isFinite(encolados) ? Number(encolados) : 0;
  if (total <= 0) return null;

  const base = `${total} ${total === 1 ? 'email en cola' : 'emails en cola'}`;
  const sinEmail = Number.isFinite(omitidos) ? Number(omitidos) : 0;
  if (sinEmail <= 0) return base;
  return `${base} · ${sinEmail} ${sinEmail === 1 ? 'omitido' : 'omitidos'} por falta de email`;
}

export function mensajeEmailEnCola(emailEncolado?: boolean): string | null {
  return emailEncolado === true ? '1 email en cola' : null;
}
