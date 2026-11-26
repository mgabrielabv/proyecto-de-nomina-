import { RECOVERY_MESSAGES } from '../../../constants';
import { ApiError, execute } from './apiClient';

interface SolicitarResponse {
  ok?: boolean;
  mensaje?: string;
}

interface VerificarResponse {
  valida?: boolean;
}

interface RestablecerResponse {
  ok?: boolean;
}

export async function solicitarRecuperacion(correo: string): Promise<string> {
  try {
    const respuesta = await execute<SolicitarResponse>('Session', 'Recovery', 'solicitar', [correo.trim()], {
      authRetry: false,
      report401: false,
    });
    return respuesta.mensaje ?? RECOVERY_MESSAGES.sent;
  } catch (error) {
    if (error instanceof ApiError && error.message) return error.message;
    throw error;
  }
}

export async function verificarTokenRecuperacion(token: string): Promise<boolean> {
  try {
    const respuesta = await execute<VerificarResponse>('Session', 'Recovery', 'verificar', [token], {
      authRetry: false,
      report401: false,
    });
    return Boolean(respuesta.valida);
  } catch {
    return false;
  }
}

export async function restablecerClave(token: string, nuevaClave: string): Promise<void> {
  await execute<RestablecerResponse>('Session', 'Recovery', 'restablecer', [token, nuevaClave], {
    authRetry: false,
    report401: false,
  });
}
