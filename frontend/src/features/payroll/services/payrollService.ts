import { execute } from '../../auth/services/apiClient';
import {
  MOCK_LATENCY_MAX,
  MOCK_LATENCY_MIN,
  MUTATION_LATENCY_MAX,
  MUTATION_LATENCY_MIN,
} from '../../../constants';
import { buildPeriods, buildReceipts, delay, randomLatency } from '../../../mocks';
import type { Employee, PayrollPeriod, PayrollPeriodType, PayrollReceipt, PayrollStatus } from '../../../types';

const statusOverrides = new Map<string, PayrollStatus>();

export async function fetchPeriods(type: PayrollPeriodType): Promise<PayrollPeriod[]> {
  await delay(randomLatency(MOCK_LATENCY_MIN, MOCK_LATENCY_MAX));
  return buildPeriods(type).map((period) => ({ ...period }));
}

export async function fetchReceipts(period: PayrollPeriod, employees: Employee[]): Promise<PayrollReceipt[]> {
  await delay(randomLatency(MOCK_LATENCY_MIN, MOCK_LATENCY_MAX));
  return buildReceipts(period, employees).map((receipt) => ({
    ...receipt,
    status: statusOverrides.get(receipt.id) ?? receipt.status,
  }));
}

export async function setReceiptsStatus(ids: string[], status: PayrollStatus): Promise<void> {
  await delay(randomLatency(MUTATION_LATENCY_MIN, MUTATION_LATENCY_MAX));
  ids.forEach((id) => statusOverrides.set(id, status));
}

/* ==============================================================================
 * TIPOS DE DATOS DEL SUBSISTEMA PAYROLL & SECURITY
 * ============================================================================== */


export interface MenuOption {
  id: number;
  nombre: string;
  descripcion: string;
  subsistema: string;
}

export interface PersonaItem {
  id: string; // UUID
  cedula: string;
  primer_nombre: string;
  segundo_nombre?: string | null;
  primer_apellido: string;
  segundo_apellido?: string | null;
  usuario_id?: string | null; // UUID del usuario asociado (o null si no tiene)
  username?: string | null;
  usuario_activo?: boolean | null;
  cargo?: string | null;
  contrato_id?: string | null;
  tipo_pago?: string | null;
  frecuencia_pago?: string | null;
  contrato_estado?: string | null;
}

export interface PerfilItem {
  id: number;
  nombre: string;
  descripcion: string;
}

/* ==============================================================================
 * REGISTRO DE PERSONAS Y DESPIDOS (Payroll/Employee, spec 015)
 * Employee devuelve las columnas en snake_case, igual que la base.
 * ============================================================================== */

export type MotivoDespido =
  | 'RENUNCIA'
  | 'DESPIDO_JUSTIFICADO'
  | 'DESPIDO_INJUSTIFICADO'
  | 'FIN_DE_CONTRATO'
  | 'JUBILACION'
  | 'FALLECIMIENTO';

export interface PersonaRegistro {
  id: string;
  cedula: string;
  primer_nombre: string;
  segundo_nombre: string | null;
  primer_apellido: string;
  segundo_apellido: string | null;
  email: string | null;
  nro_tlf: string | null;
  estado: 'ACTIVO' | 'INACTIVO';
  usuario_id: string | null;
  username: string | null;
  usuario_activo: boolean | null;
  contrato_id: string | null;
  contrato_estado: 'VIGENTE' | 'SUSPENDIDO' | 'FINALIZADO' | null;
  fecha_inicio: string | null; // "YYYY-MM-DD"
  fecha_fin: string | null; // "YYYY-MM-DD"
  tipo_pago: 'POR_HORA' | 'SALARIO_FIJO' | null;
  frecuencia_pago: 'SEMANAL' | 'QUINCENAL' | 'MENSUAL' | null;
  cargo: string | null;
  despido_id: string | null;
  despido_motivo: MotivoDespido | null;
  fecha_despido: string | null;
}

export interface PersonaFicha {
  id: string;
  cedula: string;
  primer_nombre: string;
  segundo_nombre: string | null;
  primer_apellido: string;
  segundo_apellido: string | null;
  fecha_nacimiento: string | null;
  sexo: 'M' | 'F' | null;
  estado_civil: string | null;
  nro_tlf: string | null;
  email: string | null;
  direccion: string | null;
  estado: 'ACTIVO' | 'INACTIVO';
  created_at: string;
  updated_at: string | null;
  usuario_id: string | null;
  username: string | null;
  usuario_activo: boolean | null;
  debe_cambiar_clave: boolean | null;
  ultimo_acceso: string | null;
}

export interface ContratoPersona {
  id: string;
  cargo_id: number;
  cargo: string | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  tipo_pago: string;
  frecuencia_pago: string;
  horas_semanales: string | null;
  estado: 'VIGENTE' | 'SUSPENDIDO' | 'FINALIZADO';
  created_at: string;
}

export interface DespidoPersona {
  id: string;
  contrato_id: string;
  motivo: MotivoDespido;
  fecha_despido: string;
  descripcion: string | null;
  registrado_por: string | null;
  registrado_por_username: string | null;
  created_at: string;
}

export interface PersonaDetalle {
  persona: PersonaFicha;
  contratos: ContratoPersona[];
  despidos: DespidoPersona[];
}

export interface DespidoHistorico {
  id: string;
  persona_id: string;
  contrato_id: string;
  motivo: MotivoDespido;
  fecha_despido: string;
  descripcion: string | null;
  created_at: string;
  cedula: string;
  primer_nombre: string;
  segundo_nombre: string | null;
  primer_apellido: string;
  segundo_apellido: string | null;
  contrato_inicio: string;
  contrato_fin: string;
  cargo: string | null;
  registrado_por_username: string | null;
}

export interface ResultadoDespido {
  despido: {
    id: string;
    persona_id: string;
    contrato_id: string;
    motivo: MotivoDespido;
    fecha_despido: string;
    descripcion: string | null;
    registrado_por: string | null;
    created_at: string;
  };
  contrato: { id: string; estado: 'FINALIZADO'; fecha_fin: string };
  usuarioDesactivado: boolean;
  sesionesCerradas: number;
  tokensRevocados: number;
  emailEncolado?: boolean;
  email?: {
    estado: 'NO_SOLICITADO' | 'ENCOLADO' | 'OMITIDO_SIN_CORREO';
    destinatario: string | null;
    notificacionId: string | null;
    despidoId: string;
  };
}

// 1. Cargo
export interface CargoTarifa {
  id: number;
  nombre: string;
  descripcion?: string | null;
  valor_hora_base: string | null; // Decimal string (null si no tiene tarifa)
  activo: boolean;
}

/** Catálogo completo (activos e inactivos) para administración de cargos. */
export interface CargoAdmin extends CargoTarifa {
  contratos: number;
  contratosActivos: number;
}

export interface DatosCargo {
  nombre: string;
  descripcion?: string | null;
  valorHoraBase?: string | number | null;
}

// 2. Hours
export interface RegistroHoras {
  id: string; // UUID
  persona_id: string;
  fecha: string;
  horas_normales: string | number;
  horas_extra: string | number;
  observacion?: string | null;
  created_at: string;
}

export interface RegistroHorasPeriodo extends RegistroHoras {
  cedula: string;
  primer_nombre: string;
  primer_apellido: string;
}

// 3. Affiliation
export interface Afiliacion {
  id: string; // UUID
  persona_id: string;
  tipo_aporte_id: number;
  nro_afiliacion: string;
  fecha_inscripcion: string;
  fecha_baja?: string | null;
  estado: 'ACTIVO' | 'BAJA';
  codigo?: string;
  nombre?: string;
  entidad?: string;
}

// 4. Concept
export interface ConceptoCatalogo {
  id: number;
  codigo: string;
  nombre_concepto: string;
  tipo_concepto: 'ASIGNACION' | 'DEDUCCION' | 'APORTE_PATRONAL';
  categoria: string;
  unidad: string;
  afecta_base_ley: boolean;
  activo: boolean;
}

export interface ConceptoRecurrente {
  id: string; // UUID
  persona_id: string;
  concepto_id: number;
  tipo_valor: 'MONTO_FIJO' | 'PORCENTAJE_SALARIO';
  valor: string; // Decimal string
  vigente_desde: string;
  vigente_hasta?: string | null;
  observacion?: string | null;
}

export interface ConceptoRecurrenteDetalle extends ConceptoRecurrente {
  codigo: string;
  nombre_concepto: string;
  tipo_concepto: 'ASIGNACION' | 'DEDUCCION' | 'APORTE_PATRONAL';
  categoria: string;
  unidad: string;
  afecta_base_ley: boolean;
}

// 5. Novelty
export interface Novelty {
  id: string; // UUID
  persona_id: string;
  concepto_id: number;
  periodo_nomina_id: string;
  fecha: string;
  cantidad?: string | number | null;
  monto?: string | null;
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'APLICADA';
  observacion?: string | null;
  created_at: string;
}

export interface NoveltyDetalle extends Novelty {
  cedula: string;
  primer_nombre: string;
  primer_apellido: string;
  codigo: string;
  nombre_concepto: string;
  tipo_concepto: 'ASIGNACION' | 'DEDUCCION' | 'APORTE_PATRONAL';
  categoria: string;
  unidad: string;
}

// 6. Loan
export interface PrestamoItem {
  id: string; // UUID
  persona_id: string;
  fecha_otorgamiento: string;
  monto_total: string;
  nro_cuotas: number;
  cuota_periodica: string;
  tasa_interes: string;
  estado: 'SOLICITADO' | 'ACTIVO' | 'PAGADO' | 'ANULADO';
  created_at: string;
}

export interface CuotaPrestamo {
  id: string;
  nroCuota: number;
  montoCapital: string;
  montoInteres: string;
  montoCuota: string;
  fechaVencimiento: string;
}

export interface LoanCreateResult {
  prestamo: PrestamoItem;
  cuotas: CuotaPrestamo[];
}

export interface LoanSaldoResult {
  prestamoId: string;
  cuotasPendientes: number;
  saldoPendiente: string;
}

// 7. Period
export interface PeriodoNomina {
  id: string; // UUID
  fecha_inicio: string;
  fecha_fin: string;
  frecuencia: 'SEMANAL' | 'QUINCENAL' | 'MENSUAL';
  estado: 'BORRADOR' | 'PROCESADO' | 'PAGADO';
  descripcion?: string | null;
  procesado_por?: number | null;
  fecha_proceso?: string | null;
  created_at: string;
  preNominaId?: string | null;
  preNominaVersion?: number | null;
}

export interface ReciboResumen {
  id: string;
  persona_id: string;
  periodo_nomina_id: string;
  total_asignaciones: string;
  total_deducciones: string;
  monto_total: string;
  estado: string;
}

// Resumen de nómina (spec 013). Los montos llegan como texto decimal; el
// aporte patronal es costo del patrono y NO forma parte del neto.
export interface ConceptoResumen {
  codigo: string;
  nombre_concepto: string;
  tipo_concepto: string;
  categoria: string;
  lineas: number;
  total: string;
}

export interface TotalesResumen {
  personas: number;
  total_asignaciones: string;
  total_deducciones: string;
  total_neto: string;
  total_aporte_patronal: string;
  costo_total: string;
}

export interface ResumenNomina {
  periodo: PeriodoNomina;
  totales: TotalesResumen;
  por_concepto: ConceptoResumen[];
}

export interface PeriodoConTotales extends PeriodoNomina {
  personas: number;
  total_asignaciones: string;
  total_deducciones: string;
  total_neto: string;
  total_aporte_patronal: string;
  costo_total: string;
}

export interface ReciboItem {
  id: string; // UUID
  persona_id: string;
  periodo_nomina_id: string;
  contrato_id?: string;
  fecha_emision: string;
  total_asignaciones: string;
  total_deducciones: string;
  monto_total: string;
  estado: 'BORRADOR' | 'PROCESADO' | 'PAGADO' | 'ANULADO';
  fecha_pago?: string | null;
  metodo_pago?: string | null;
  referencia_pago?: string | null;
  cedula?: string;
  primer_nombre?: string;
  primer_apellido?: string;
  fecha_inicio?: string;
  fecha_fin?: string;
  frecuencia?: string;
}

// 8. Receipt
export interface ReciboDetalle extends ReciboItem {
  cuenta_bancaria_id?: string | null;
  pagado_por?: number | null;
}

export interface LineaReciboDetalle {
  id: string;
  recibo_pago_id: string;
  concepto_id?: number;
  cuota_prestamo_id?: string | null;
  novedad_id?: string | null;
  concepto_persona_id?: string | null;
  parametro_aporte_id?: number | null;
  base_calculo: string;
  tasa_aplicada: string;
  cantidad_unidades: string;
  monto: string;
  codigo: string;
  nombre_concepto: string;
  tipo_concepto: 'ASIGNACION' | 'DEDUCCION' | 'APORTE_PATRONAL';
  categoria: string;
  unidad: string;
}

// PDF del recibo armado en el servidor y entregado en base64 (spec 014).
export interface ReciboPdf {
  nombreArchivo: string;
  mimeType: string;
  tamanioBytes: number;
  contenidoBase64: string;
}

/* ==============================================================================
 * TIPOS DE PRE-NÓMINA (Payroll/PrePayroll)
 * Los montos viajan y se pintan como string: nunca number de coma flotante.
 * ============================================================================== */

export type TipoConcepto = 'ASIGNACION' | 'DEDUCCION' | 'APORTE_PATRONAL';
export type OrigenLinea =
  | 'CALCULADA' | 'RECURRENTE' | 'NOVEDAD' | 'PRESTAMO' | 'LEY' | 'MANUAL';

export interface PrePayrollLinea {
  id: string;
  conceptoId: number;
  codigo: string;
  nombreConcepto: string;
  tipoConcepto: TipoConcepto;
  categoria: string;
  unidad: string;
  origen: OrigenLinea;
  editable: boolean;
  editada: boolean;
  cuotaPrestamoId: string | null;
  novedadId: string | null;
  conceptoPersonaId: number | null;
  parametroAporteId: number | null;
  baseCalculo: string | null;
  tasaAplicada: string | null;
  cantidadUnidades: string | null;
  monto: string;
}

export interface PrePayrollRecibo {
  id: string;
  personaId: string;
  cedula: string;
  nombre: string;
  contratoId: string;
  totalAsignaciones: string;
  totalDeducciones: string;
  montoTotal: string;
  lineas: PrePayrollLinea[];
}

export interface PrePayrollDetalle {
  preNomina: {
    id: string;
    periodoId: string;
    periodo: {
      fechaInicio: string;
      fechaFin: string;
      frecuencia: 'SEMANAL' | 'QUINCENAL' | 'MENSUAL';
      descripcion: string | null;
    };
    version: number;
    generadoPor: string | null;
    fechaGeneracion: string;
    actualizadoPor: string | null;
    fechaActualizacion: string | null;
    recibos: number;
    totalAsignaciones: string;
    totalDeducciones: string;
    totalAportePatronal: string;
    montoTotal: string;
  };
  recibos: PrePayrollRecibo[];
}

/* ==============================================================================
 * SERVICIOS DEL SUBSISTEMA PAYROLL
 * ============================================================================== */

export const CargoService = {
  listarCargosTarifa: () =>
    execute<CargoTarifa[]>('Payroll', 'Cargo', 'listarCargosTarifa', []),

  // Administración (solo Superusuario muta; Administrador también lista).
  listarParaAdmin: () =>
    execute<CargoAdmin[]>('Payroll', 'Cargo', 'listarCargosAdmin', []),

  crear: (datos: DatosCargo) =>
    execute<CargoAdmin>('Payroll', 'Cargo', 'crearCargo', [
      datos.nombre,
      datos.descripcion ?? null,
      datos.valorHoraBase ?? null,
    ]),

  editar: (cargoId: number, datos: DatosCargo) =>
    execute<CargoAdmin>('Payroll', 'Cargo', 'editarCargo', [
      cargoId,
      datos.nombre,
      datos.descripcion ?? null,
      datos.valorHoraBase ?? null,
    ]),

  cambiarEstado: (cargoId: number, activo: boolean) =>
    execute<CargoAdmin & { cambio: boolean }>('Payroll', 'Cargo', 'cambiarEstadoCargo', [
      cargoId,
      activo,
    ]),

  actualizarValorHora: (cargoId: number, valorHora: number | string) =>
    execute<CargoTarifa>('Payroll', 'Cargo', 'actualizarValorHora', [cargoId, valorHora]),
};

export const HoursService = {
  registrar: (
    personaId: string,
    fecha: string,
    horasNormales: number,
    horasExtra = 0,
    observacion: string | null = null,
  ) =>
    execute<RegistroHoras>('Payroll', 'Hours', 'registrar', [
      personaId,
      fecha,
      horasNormales,
      horasExtra,
      observacion,
    ]),

  listarPorPersona: (personaId: string, fechaInicio: string, fechaFin: string) =>
    execute<RegistroHoras[]>('Payroll', 'Hours', 'listarPorPersona', [
      personaId,
      fechaInicio,
      fechaFin,
    ]),

  listarPorPeriodo: (periodoId: string) =>
    execute<RegistroHorasPeriodo[]>('Payroll', 'Hours', 'listarPorPeriodo', [periodoId]),

  misHoras: (fechaInicio?: string, fechaFin?: string) => {
    const params = fechaInicio
      ? fechaFin
        ? [fechaInicio, fechaFin]
        : [fechaInicio]
      : [];
    return execute<RegistroHoras[]>('Payroll', 'Hours', 'misHoras', params);
  },

  eliminar: (id: string) =>
    execute<{ ok: boolean; id: string }>('Payroll', 'Hours', 'eliminar', [id]),

  registrarExtra: (
    personaId: string,
    fecha: string,
    horasExtra: number,
    observacion: string | null = null,
  ) =>
    execute<RegistroHoras>('Payroll', 'Hours', 'registrarExtra', [
      personaId,
      fecha,
      horasExtra,
      observacion,
    ]),

  listarExtrasPorPeriodo: (periodoId: string) =>
    execute<RegistroHorasPeriodo[]>('Payroll', 'Hours', 'listarExtrasPorPeriodo', [periodoId]),

  quitarExtra: (id: string) =>
    execute<{ ok: boolean; id: string; eliminado: boolean }>('Payroll', 'Hours', 'quitarExtra', [id]),
};

export const AffiliationService = {
  registrar: (
    personaId: string,
    tipoAporteId: number,
    nroAfiliacion: string,
    fechaInscripcion: string,
  ) =>
    execute<Afiliacion>('Payroll', 'Affiliation', 'registrar', [
      personaId,
      tipoAporteId,
      nroAfiliacion,
      fechaInscripcion,
    ]),

  listar: (personaId: string) =>
    execute<Afiliacion[]>('Payroll', 'Affiliation', 'listar', [personaId]),

  darDeBaja: (afiliacionId: string, fechaBaja: string) =>
    execute<Afiliacion>('Payroll', 'Affiliation', 'darDeBaja', [afiliacionId, fechaBaja]),
};

export const ConceptService = {
  listar: () =>
    execute<ConceptoCatalogo[]>('Payroll', 'Concept', 'listar', []),

  asignarRecurrente: (
    personaId: string,
    conceptoId: number,
    valor: string | number,
    vigenteDesde: string,
    tipoValor: 'MONTO_FIJO' | 'PORCENTAJE_SALARIO' = 'MONTO_FIJO',
    vigenteHasta: string | null = null,
    observacion: string | null = null,
  ) =>
    execute<ConceptoRecurrente>('Payroll', 'Concept', 'asignarRecurrente', [
      personaId,
      conceptoId,
      valor,
      vigenteDesde,
      tipoValor,
      vigenteHasta,
      observacion,
    ]),

  quitarRecurrente: (id: string, fechaHasta: string) =>
    execute<{ id: string }>('Payroll', 'Concept', 'quitarRecurrente', [id, fechaHasta]),

  listarRecurrentes: (personaId: string) =>
    execute<ConceptoRecurrenteDetalle[]>('Payroll', 'Concept', 'listarRecurrentes', [personaId]),
};

export const NoveltyService = {
  registrar: (
    personaId: string,
    conceptoId: number,
    periodoId: string,
    fecha: string,
    cantidad: number | string | null = null,
    monto: number | string | null = null,
    observacion: string | null = null,
  ) =>
    execute<Novelty>('Payroll', 'Novelty', 'registrar', [
      personaId,
      conceptoId,
      periodoId,
      fecha,
      cantidad,
      monto,
      observacion,
    ]),

  aprobar: (id: string) =>
    execute<{ id: string; estado: 'APROBADA' }>('Payroll', 'Novelty', 'aprobar', [id]),

  rechazar: (id: string) =>
    execute<{ id: string; estado: 'RECHAZADA' }>('Payroll', 'Novelty', 'rechazar', [id]),

  listarPorPeriodo: (periodoId: string) =>
    execute<NoveltyDetalle[]>('Payroll', 'Novelty', 'listarPorPeriodo', [periodoId]),
};

export const LoanService = {
  crear: (
    personaId: string,
    fechaOtorgamiento: string,
    montoTotal: number | string,
    nroCuotas: number,
    tasaInteres = 0,
  ) =>
    execute<LoanCreateResult>('Payroll', 'Loan', 'crear', [
      personaId,
      fechaOtorgamiento,
      montoTotal,
      nroCuotas,
      tasaInteres,
    ]),

  listar: (personaId: string) =>
    execute<PrestamoItem[]>('Payroll', 'Loan', 'listar', [personaId]),

  saldos: (prestamoId: string) =>
    execute<LoanSaldoResult>('Payroll', 'Loan', 'saldos', [prestamoId]),

  anular: (prestamoId: string) =>
    execute<{ id: string; estado: 'ANULADO' }>('Payroll', 'Loan', 'anular', [prestamoId]),

  aprobar: (prestamoId: string) =>
    execute<{ id: string; estado: 'ACTIVO' }>('Payroll', 'Loan', 'aprobar', [prestamoId]),

  rechazar: (prestamoId: string) =>
    execute<{ id: string; estado: 'ANULADO' }>('Payroll', 'Loan', 'rechazar', [prestamoId]),

  misPrestamos: () =>
    execute<PrestamoItem[]>('Payroll', 'Loan', 'misPrestamos', []),
};

export const PeriodService = {
  crear: (
    frecuencia: 'SEMANAL' | 'QUINCENAL' | 'MENSUAL',
    fechaInicio: string,
    fechaFin: string,
    descripcion: string | null = null,
  ) =>
    execute<PeriodoNomina>('Payroll', 'Period', 'crear', [
      frecuencia,
      fechaInicio,
      fechaFin,
      descripcion,
    ]),

  procesar: (periodoId: string) =>
    execute<{ periodo: PeriodoNomina; recibos: ReciboResumen[] }>(
      'Payroll',
      'Period',
      'procesar',
      [periodoId],
    ),

  pagar: (
    periodoId: string,
    fechaPago: string,
    metodoPago: 'TRANSFERENCIA' | 'PAGO_MOVIL' | 'EFECTIVO' | 'CHEQUE',
    referenciaPago: string | null = null,
    cuentaBancariaId: string | null = null,
    opciones: { enviarEmails?: boolean; enviarAvisoColectivo?: boolean } = {},
  ) =>
    execute<{ periodo: PeriodoNomina; recibosPagados: number; encolados?: number; omitidos?: number }>(
      'Payroll',
      'Period',
      'pagar',
      [periodoId, fechaPago, metodoPago, referenciaPago, cuentaBancariaId, opciones],
    ),

  anular: (periodoId: string) =>
    execute<{ periodoId: string; estado: 'BORRADOR'; recibosEliminados: number }>(
      'Payroll',
      'Period',
      'anular',
      [periodoId],
    ),

  listar: () =>
    execute<PeriodoNomina[]>('Payroll', 'Period', 'listar', []),

  ver: (periodoId: string) =>
    execute<{
      periodo: PeriodoNomina;
      recibos: ReciboItem[];
      preNomina: { id: string; version: number } | null;
    }>(
      'Payroll',
      'Period',
      'ver',
      [periodoId],
    ),

  // Resumen de solo lectura: totales del período y desglose por concepto.
  resumen: (periodoId: string) =>
    execute<ResumenNomina>('Payroll', 'Period', 'resumen', [periodoId]),

  // Histórico de períodos con sus totales (incluye aporte patronal).
  listarConTotales: () =>
    execute<PeriodoConTotales[]>('Payroll', 'Period', 'listarConTotales', []),
};

export const PrePayrollService = {
  generar: (periodoId: string) =>
    execute<PrePayrollDetalle>('Payroll', 'PrePayroll', 'generar', [periodoId]),

  ver: (preNominaId: string) =>
    execute<PrePayrollDetalle>('Payroll', 'PrePayroll', 'ver', [preNominaId]),

  guardar: (
    preNominaId: string,
    version: number,
    body: {
      recibos: {
        reciboId: string;
        lineas: {
          id: string | null;
          conceptoId?: number;
          monto: string;
          cantidadUnidades: string | null;
        }[];
      }[];
    },
  ) =>
    execute<PrePayrollDetalle>('Payroll', 'PrePayroll', 'guardar', [
      preNominaId,
      version,
      body,
    ]),

  eliminar: (preNominaId: string) =>
    execute<{ eliminada: true; preNominaId: string; periodoId: string }>(
      'Payroll',
      'PrePayroll',
      'eliminar',
      [preNominaId],
    ),

  confirmar: (preNominaId: string, version: number) =>
    execute<{
      periodo: { id: string; estado: 'PROCESADO' };
      recibos: { id: string; personaId: string; montoTotal: string }[];
      novedadesAplicadas: number;
      cuotasDescontadas: number;
      prestamosPagados: number;
      preNominaEliminada: true;
    }>('Payroll', 'PrePayroll', 'confirmar', [preNominaId, version]),
};

export const ReceiptService = {
  ver: (reciboId: string) =>
    execute<{ recibo: ReciboDetalle; detalle: LineaReciboDetalle[] }>(
      'Payroll',
      'Receipt',
      'ver',
      [reciboId],
    ),

  listarPorPeriodo: (periodoId: string) =>
    execute<ReciboItem[]>('Payroll', 'Receipt', 'listarPorPeriodo', [periodoId]),

  misRecibos: () =>
    execute<ReciboItem[]>('Payroll', 'Receipt', 'misRecibos', []),

  miDesglose: (reciboId: string) =>
    execute<{ recibo: ReciboDetalle; detalle: LineaReciboDetalle[] }>(
      'Payroll',
      'Receipt',
      'miDesglose',
      [reciboId],
    ),

  generarPdf: (reciboId: string) =>
    execute<ReciboPdf>('Payroll', 'Receipt', 'generarPdf', [reciboId]),
};

/* ==============================================================================
 * REGISTRO DE PERSONAS Y DESPIDOS (Payroll/Employee)
 * ============================================================================== */

export const EmployeeService = {
  listar: (estado: 'ACTIVO' | 'INACTIVO' | 'TODOS' = 'TODOS') =>
    execute<PersonaRegistro[]>('Payroll', 'Employee', 'listar', [estado]),

  ver: (personaId: string) =>
    execute<PersonaDetalle>('Payroll', 'Employee', 'ver', [personaId]),

  despedir: (
    personaId: string,
    motivo: MotivoDespido,
    fecha: string,
    descripcion: string | null = null,
    opciones: {
      enviarEmail?: boolean;
      emailDestino?: string | null;
      enviarAvisoColectivo?: boolean;
    } = {},
  ) =>
    execute<ResultadoDespido>('Payroll', 'Employee', 'despedir', [
      personaId,
      motivo,
      fecha,
      descripcion,
      opciones,
    ]),

  listarDespidos: () =>
    execute<DespidoHistorico[]>('Payroll', 'Employee', 'listarDespidos', []),

  listarMotivos: () =>
    execute<MotivoDespido[]>('Payroll', 'Employee', 'listarMotivos', []),
};

/* ==============================================================================
 * SERVICIOS AUXILIARES DE SECURITY
 * ============================================================================== */

export const SecurityService = {
  getMenuOptions: (perfilId?: number) =>
    execute<MenuOption[]>(
      'Security',
      'Menu',
      'getOptions',
      perfilId === undefined ? [] : [perfilId],
    ),

  listarPersonas: () =>
    execute<PersonaItem[]>('Security', 'User', 'listarPersonas', []),

  listarPerfiles: () =>
    execute<PerfilItem[]>('Security', 'User', 'listarPerfiles', []),
};
