import { ApiError, execute } from '../../auth/services/apiClient';

export type MaritalStatus = 'SOLTERO' | 'CASADO' | 'DIVORCIADO' | 'VIUDO' | 'CONCUBINO';
export type Sex = 'M' | 'F';
export type PaymentType = 'POR_HORA' | 'SALARIO_FIJO';
export type PaymentFrequency = 'SEMANAL' | 'QUINCENAL' | 'MENSUAL';

export interface LaborData {
  cargo_id: number;
  fecha_inicio: string;
  tipo_pago: PaymentType;
  frecuencia_pago: PaymentFrequency;
  monto: number;
  horas_semanales?: number;
  fecha_fin?: string;
  vigente_desde?: string;
  vigente_hasta?: string;
  motivo?: string;
}

export interface RegistrationPayload {
  cedula: string;
  primer_nombre: string;
  primer_apellido: string;
  username: string;
  password: string;
  perfiles: number[];
  segundo_nombre?: string;
  segundo_apellido?: string;
  fecha_nacimiento?: string;
  sexo?: Sex;
  estado_civil?: MaritalStatus;
  nro_tlf?: string;
  email?: string;
  direccion?: string;
  laboral?: LaborData;
}

// El mismo contrato lo devuelve el 200 de `verificarDisponibilidad` y el
// 409 de `registrar`; el front no interpreta el texto del error.
export interface DetalleDisponibilidad {
  valor: string;
  disponible: boolean;
  mensaje: string | null;
}

export interface DisponibilidadRegistro {
  disponible: boolean;
  campos: Partial<Record<'cedula' | 'email' | 'username', DetalleDisponibilidad>>;
  conflictos: Array<'cedula' | 'email' | 'username'>;
}

export interface RegistrationResult {
  ok: boolean;
  error?: string;
  detalles?: DisponibilidadRegistro;
}

const esDisponibilidad = (valor: unknown): valor is DisponibilidadRegistro => {
  if (!valor || typeof valor !== 'object') return false;
  const candidato = valor as Partial<DisponibilidadRegistro>;
  return (
    typeof candidato.disponible === 'boolean' &&
    Boolean(candidato.campos) &&
    Array.isArray(candidato.conflictos)
  );
};

export async function verificarDisponibilidad(datos: {
  cedula?: string | null;
  username?: string | null;
  email?: string | null;
}): Promise<DisponibilidadRegistro> {
  return execute<DisponibilidadRegistro>('Security', 'User', 'verificarDisponibilidad', [datos]);
}

export async function registerPerson(payload: RegistrationPayload): Promise<RegistrationResult> {
  try {
    await execute('Security', 'User', 'registrar', [payload]);
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        ok: false,
        error: error.message,
        // Solo el 409 de conflictos trae este objeto; un 400 no lo tiene.
        detalles: esDisponibilidad(error.detalles) ? error.detalles : undefined,
      };
    }
    return { ok: false, error: 'No se pudo registrar la persona. Inténtalo de nuevo.' };
  }
}
