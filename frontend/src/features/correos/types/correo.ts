// DTOs del BO Payroll/Correo. Se conserva snake_case porque es lo que llega
// del endpoint único; la traducción a etiquetas vive en constants/status.

export const CORREO_ESTADOS = ['PENDIENTE', 'ENVIANDO', 'ENVIADO', 'FALLIDO'] as const;
export type CorreoEstado = (typeof CORREO_ESTADOS)[number];

export const CORREO_TIPOS = [
  'RECIBO_PAGO',
  'DESPIDO',
  'RECUPERACION',
  'AVISO',
] as const;
export type CorreoTipo = (typeof CORREO_TIPOS)[number];

export interface CorreoItem {
  id: string;
  tipo: CorreoTipo;
  referencia_tipo: string | null;
  referencia_id: string | null;
  periodo_id: string | null;
  persona_id: string | null;
  destinatario: string;
  asunto: string;
  cuerpo: string;
  estado: CorreoEstado;
  proveedor: string | null;
  intentos: number;
  ultimo_error: string | null;
  creado_en: string;
  enviado_en: string | null;
  proximo_intento: string | null;
  adjunto_nombre: string | null;
  periodo_descripcion: string | null;
  persona_nombre: string | null;
}

export interface CorreoFiltros {
  tipo?: CorreoTipo | null;
  estado?: CorreoEstado | null;
  periodoId?: string | null;
  personaId?: string | null;
  busqueda?: string;
  limite?: number;
  offset?: number;
}

export interface CorreoListado {
  correos: CorreoItem[];
  total: number;
  limite: number;
  offset: number;
}

export interface CorreoEstadoServicio {
  proveedor: string;
  configurado: boolean;
  motivo?: string;
  remitente: string;
  workerActivo: boolean;
}

export interface CorreoConteo {
  periodoId: string | null;
  PENDIENTE: number;
  ENVIANDO: number;
  ENVIADO: number;
  FALLIDO: number;
}

export interface CorreoResumen {
  totales: Omit<CorreoConteo, 'periodoId'>;
  porPeriodo: CorreoConteo[];
  periodo?: CorreoConteo;
}

export interface CorreoProcesamiento {
  enviados: number;
  fallidos: number;
  pendientes: number;
}

export interface PlantillaCorreo {
  clave: CorreoTipo;
  nombre: string;
  descripcion: string;
  campos: string[];
}

export interface CorreoVistaPrevia {
  clave: string;
  asunto: string;
  texto: string;
  html: string;
}

export interface CorreoReenviado {
  id: string;
  estado: 'PENDIENTE';
  destinatario: string;
  asunto: string;
}

export interface CorreoEncolado {
  id: string;
  destinatario: string;
  asunto: string;
}
