// DTOs del BO Payroll/Email. Se conserva snake_case porque es lo que llega
// del endpoint único; la traducción a etiquetas vive en constants/status.

export const CORREO_ESTADOS = ['PENDIENTE', 'ENVIANDO', 'ENVIADO', 'FALLIDO'] as const;
export type EmailEstado = (typeof CORREO_ESTADOS)[number];

export const CORREO_TIPOS = [
  'RECIBO_PAGO',
  'DESPIDO',
  'RECUPERACION',
  'AVISO',
] as const;
export type EmailTipo = (typeof CORREO_TIPOS)[number];

export interface EmailItem {
  id: string;
  tipo: EmailTipo;
  referencia_tipo: string | null;
  referencia_id: string | null;
  periodo_id: string | null;
  persona_id: string | null;
  destinatario: string;
  asunto: string;
  cuerpo: string;
  estado: EmailEstado;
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

export interface EmailFiltros {
  tipo?: EmailTipo | null;
  estado?: EmailEstado | null;
  periodoId?: string | null;
  personaId?: string | null;
  busqueda?: string;
  limite?: number;
  offset?: number;
}

export interface EmailListado {
  emails: EmailItem[];
  total: number;
  limite: number;
  offset: number;
}

export interface EmailEstadoServicio {
  proveedor: string;
  configurado: boolean;
  motivo?: string;
  remitente: string;
  workerActivo: boolean;
}

export interface EmailConteo {
  periodoId: string | null;
  PENDIENTE: number;
  ENVIANDO: number;
  ENVIADO: number;
  FALLIDO: number;
}

export interface EmailResumen {
  totales: Omit<EmailConteo, 'periodoId'>;
  porPeriodo: EmailConteo[];
  periodo?: EmailConteo;
}

export interface EmailProcesamiento {
  enviados: number;
  fallidos: number;
  pendientes: number;
}

export interface PlantillaEmail {
  clave: EmailTipo;
  nombre: string;
  descripcion: string;
  campos: string[];
}

export interface EmailVistaPrevia {
  clave: string;
  asunto: string;
  texto: string;
  html: string;
}

export interface EmailReenviado {
  id: string;
  estado: 'PENDIENTE';
  destinatario: string;
  asunto: string;
}

export interface EmailEncolado {
  id: string;
  destinatario: string;
  asunto: string;
}
