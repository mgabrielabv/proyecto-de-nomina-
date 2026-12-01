import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Play,
  CreditCard,
  RotateCcw,
  Eye,
  ArrowRight,
  FileText,
  Printer,
  Mail,
} from 'lucide-react';
import { staggerContainer, fadeUpItem } from '../../animations/variants';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ResponsiveTable, type TableColumn } from '../../components/ui/Table';
import { ActionMenu, type ActionMenuItem } from '../../components/ui/ActionMenu';
import { Modal } from '../../components/ui/Modal';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber/AnimatedNumber';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useLocation, useNavigate } from 'react-router-dom';
import { useToastStore } from '../../store';
import { ReporteFinalPeriodo } from '../../features/payroll/components/ReporteFinalPeriodo';
import { PeriodTimeline } from '../../features/payroll/components/PeriodTimeline';
import { SeguimientoCorreos } from '../../features/correos';
import { CorreoService, type CorreoVistaPrevia } from '../../features/correos';
import { isValidEmail } from '../../features/auth/validators';
import {
  PeriodService,
  ReceiptService,
  type PeriodoNomina,
  type PeriodoConTotales,
  type ResumenNomina,
  type ReciboItem,
  type ReciboResumen,
} from '../../features/payroll/services';
import {
  aCentavos,
  deCentavos,
  formatMoney,
  toISODate,
  descargarPdfBase64,
  mensajeCorreosEnCola,
  formatPeriodRange,
  formatPeriodDate,
  formatPeriodTime,
  formatPeriodDescription,
} from '../../utils';
import {
  METODO_PAGO_LABEL,
  PERIODO_ESTADO_LABEL,
  PERIODO_ESTADO_TONE,
  ROUTES,
  type PeriodoEstado,
} from '../../constants';

// Los DECIMAL del backend llegan como texto: sumar en céntimos con enteros y
// dividir solo al mostrar. Nunca `+= Number(...)` sobre strings de dinero.

export function PeriodsPage() {
  const [periods, setPeriods] = useState<PeriodoConTotales[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const periodoFinalId = (location.state as { periodoFinalId?: string } | null)?.periodoFinalId;
  const [procesar409, setProcesar409] = useState<{
    preNominaId: string;
    periodoId: string;
  } | null>(null);

  // Modal Crear Período
  const [createOpen, setCreateOpen] = useState(false);
  const [frecuencia, setFrecuencia] = useState<'SEMANAL' | 'QUINCENAL' | 'MENSUAL'>('QUINCENAL');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  // Modal Ver Detalle de Período
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodoNomina | null>(null);
  const [periodReceipts, setPeriodReceipts] = useState<ReciboItem[]>([]);
  const [resumen, setResumen] = useState<ResumenNomina | null>(null);
  const [resumenLoading, setResumenLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [reporteOpen, setReporteOpen] = useState(false);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);

  // Modal Pagar Período
  const [payOpen, setPayOpen] = useState(false);
  const [fechaPago, setFechaPago] = useState(toISODate(new Date()));
  const [metodoPago, setMetodoPago] = useState<'TRANSFERENCIA' | 'PAGO_MOVIL' | 'EFECTIVO' | 'CHEQUE'>('TRANSFERENCIA');
  const [referenciaPago, setReferenciaPago] = useState('');
  const [payError, setPayError] = useState<string | null>(null);

  // Vista previa y edición de destinatarios antes de pagar. Los correos se
  // escriben en la BD en este momento: `Period.pagar` toma `persona.email`.
  const [correoPreview, setCorreoPreview] = useState<CorreoVistaPrevia | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [edicionesCorreo, setEdicionesCorreo] = useState<Record<string, string>>({});

  // Seguimiento de la outbox después del pago. El componente sondea mientras
  // esté montado; aquí solo se monta dentro de este modal.
  const [correoOpen, setCorreoOpen] = useState(false);

  // Modal Anular Período
  const [anularOpen, setAnularOpen] = useState(false);

  // Modal Resumen tras Procesar
  const [processSummary, setProcessSummary] = useState<{
    recibosCount: number;
    totalAsignaciones: number;
    totalDeducciones: number;
    montoTotal: number;
  } | null>(null);

  const pushToast = useToastStore((s) => s.push);

  const loadPeriods = async () => {
    setLoading(true);
    try {
      const data = await PeriodService.listarConTotales();
      setPeriods(Array.isArray(data) ? data : []);
    } catch (err: any) {
      pushToast(err?.message ?? 'Error al cargar períodos', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPeriods();
  }, []);

  // La vista previa se pide al backend: es la misma plantilla que usará el
  // worker, con los datos reales del período. Así no hay dos textos que
  // puedan divergir entre el modal y el correo entregado.
  useEffect(() => {
    if (!payOpen || !selectedPeriod) return;
    let vivo = true;
    setPreviewLoading(true);
    setPreviewError(null);
    const primera = periodReceipts[0];
    const nombre = primera
      ? [primera.primer_nombre, primera.primer_apellido].filter(Boolean).join(' ')
      : 'empleado/a';
    CorreoService.vistaPrevia('RECIBO_PAGO', {
      nombre,
      periodo: formatPeriodDescription(
        selectedPeriod.descripcion,
        selectedPeriod.fecha_inicio,
        selectedPeriod.fecha_fin,
      ),
      fechaPago,
      monto: resumen ? formatMoney(resumen.totales.total_neto) : '—',
      metodoPago: METODO_PAGO_LABEL[metodoPago],
    })
      .then((vista) => {
        if (vivo) setCorreoPreview(vista);
      })
      .catch((err: unknown) => {
        if (vivo) {
          setCorreoPreview(null);
          setPreviewError(err instanceof Error ? err.message : 'No se pudo generar la vista previa.');
        }
      })
      .finally(() => {
        if (vivo) setPreviewLoading(false);
      });
    return () => {
      vivo = false;
    };
  }, [payOpen, selectedPeriod, fechaPago, metodoPago, resumen, periodReceipts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!fechaInicio || !fechaFin) {
      setCreateError('Las fechas de inicio y fin son obligatorias');
      return;
    }
    setActionBusy(true);
    try {
      await PeriodService.crear(frecuencia, fechaInicio, fechaFin, descripcion || null);
      pushToast('Período creado exitosamente', 'success');
      setCreateOpen(false);
      setFechaInicio('');
      setFechaFin('');
      setDescripcion('');
      await loadPeriods();
    } catch (err: any) {
      setCreateError(err?.message ?? 'Error al crear período');
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerDetalle = useCallback(async (periodo: PeriodoNomina) => {
    setSelectedPeriod(periodo);
    setDetailOpen(true);
    setDetailLoading(true);
    setResumenLoading(true);
    setResumen(null);
    try {
      const [res, resumenData] = await Promise.all([
        PeriodService.ver(periodo.id),
        PeriodService.resumen(periodo.id),
      ]);
      setSelectedPeriod(res.periodo ?? periodo);
      setPeriodReceipts(res.recibos ?? []);
      setResumen(resumenData ?? null);
    } catch (err: any) {
      pushToast(err?.message ?? 'Error al cargar detalle del período', 'error');
    } finally {
      setDetailLoading(false);
      setResumenLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (!periodoFinalId || loading) return;

    const periodo = periods.find((item) => item.id === periodoFinalId);
    navigate(location.pathname, { replace: true, state: null });
    if (!periodo) {
      pushToast('La nómina se confirmó, pero no se encontró el período para mostrar el detalle.', 'error');
      return;
    }

    void handleVerDetalle(periodo);
  }, [handleVerDetalle, loading, location.pathname, navigate, periodoFinalId, periods, pushToast]);

  // La acción del menú de filas abre el pago sin abrir el detalle: carga los
  // recibos y el resumen para que la vista previa use datos reales.
  const cargarDatosPago = async (periodo: PeriodoNomina) => {
    setSelectedPeriod(periodo);
    setPayError(null);
    setPreviewError(null);
    setEdicionesCorreo({});
    setPeriodReceipts([]);
    setResumen(null);
    setResumenLoading(true);
    setPayOpen(true);
    try {
      const [res, resumenData] = await Promise.all([
        PeriodService.ver(periodo.id),
        PeriodService.resumen(periodo.id),
      ]);
      setSelectedPeriod(res.periodo ?? periodo);
      setPeriodReceipts(res.recibos ?? []);
      setResumen(resumenData ?? null);
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Error al preparar el pago', 'error');
    } finally {
      setResumenLoading(false);
    }
  };

  const handleDescargarPdf = async (recibo: ReciboItem) => {
    setPdfBusyId(recibo.id);
    try {
      const pdf = await ReceiptService.generarPdf(recibo.id);
      descargarPdfBase64(pdf);
      pushToast('Recibo descargado', 'success');
    } catch (err: any) {
      pushToast(err?.message ?? 'No se pudo descargar el recibo', 'error');
    } finally {
      setPdfBusyId(null);
    }
  };

  // La nómina emitida (PROCESADO o PAGADO) ya tiene recibos definitivos: el
  // reporte es solo lectura y usa los datos que ya trajo el detalle.
  const handleAbrirReporte = () => {
    setDetailOpen(false);
    setReporteOpen(true);
  };

  const handleImprimirReporte = () => {
    window.print();
  };

  const procesarPeriodo = async (periodo: PeriodoNomina) => {
    setActionBusy(true);
    try {
      const res = await PeriodService.procesar(periodo.id);
      pushToast('Nómina procesada exitosamente', 'success');

      // Calcular resumen. El dinero llega como texto decimal: se suma en
      // céntimos con enteros y se divide solo para mostrar.
      const recibos: ReciboResumen[] = res.recibos ?? [];
      let centAsig = 0;
      let centDed = 0;
      let centNet = 0;
      recibos.forEach((r: ReciboResumen) => {
        centAsig += aCentavos(r.total_asignaciones);
        centDed += aCentavos(r.total_deducciones);
        centNet += aCentavos(r.monto_total);
      });

      setProcessSummary({
        recibosCount: recibos.length,
        totalAsignaciones: deCentavos(centAsig),
        totalDeducciones: deCentavos(centDed),
        montoTotal: deCentavos(centNet),
      });

      await loadPeriods();
      // Refrescar detalle
      await handleVerDetalle({ ...periodo, estado: 'PROCESADO' });
    } catch (err: any) {
      const msg = err?.message ?? 'Error al procesar período';
      if (err.status === 409 && msg.includes('pre-nómina sin confirmar')) {
        setProcesar409({ preNominaId: periodo.preNominaId!, periodoId: periodo.id });
      } else {
        pushToast(msg, 'error');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleProcesar = async () => {
    if (!selectedPeriod) return;
    await procesarPeriodo(selectedPeriod);
  };

  const handleAbrirPago = () => {
    if (selectedPeriod) void cargarDatosPago(selectedPeriod);
  };

  // Los cambios de destinatario se escriben antes de pagar: `Period.pagar`
  // lee `persona.email` al encolar. Un campo vacío conserva el correo actual.
  const guardarEdicionesCorreo = async () => {
    const cambios = Object.entries(edicionesCorreo)
      .map(([personaId, correo]) => [personaId, correo.trim()] as const)
      .filter(([, correo]) => correo.length > 0);
    if (cambios.some(([, correo]) => !isValidEmail(correo))) {
      setPayError('Revisa los correos: alguno no tiene un formato válido.');
      return false;
    }
    for (const [personaId, correo] of cambios) {
      await CorreoService.actualizarEmail(personaId, correo);
    }
    if (cambios.length > 0) {
      setEdicionesCorreo({});
    }
    return true;
  };

  const handlePagar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeriod) return;
    setPayError(null);
    setActionBusy(true);
    try {
      if (!(await guardarEdicionesCorreo())) return;
      const res = await PeriodService.pagar(
        selectedPeriod.id,
        fechaPago,
        metodoPago,
        referenciaPago || null,
        // Sin catálogo de cuentas bancarias todavía: null hace que el backend
        // use la cuenta principal activa. Ver Anexo D del prompt.
        null,
        // Cada persona recibe solo su recibo; no se publica el pago a todos.
        { enviarCorreos: true, enviarAvisoColectivo: false },
      );
      pushToast(`Período pagado con éxito (${res.recibosPagados} recibos actualizados)`, 'success');
      const cola = mensajeCorreosEnCola(res.encolados, res.omitidos);
      if (cola) pushToast(cola, 'info');
      setPayOpen(false);
      await loadPeriods();
      await handleVerDetalle({ ...selectedPeriod, estado: 'PAGADO' });
      setCorreoOpen(true);
    } catch (err: any) {
      setPayError(err?.message ?? 'Error al registrar pago');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAnular = async () => {
    if (!selectedPeriod) return;
    setActionBusy(true);
    try {
      const res = await PeriodService.anular(selectedPeriod.id);
      pushToast(`Período anulado. ${res.recibosEliminados} recibos eliminados.`, 'success');
      setAnularOpen(false);
      await loadPeriods();
      await handleVerDetalle({ ...selectedPeriod, estado: 'BORRADOR' });
    } catch (err: any) {
      pushToast(err?.message ?? 'Error al anular período', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Ancho mínimo de la tabla: 224 + 80 + 124×4 + 132 + 132 + 60 = 1124 px.
  // Con table-layout: fixed y width: 100%, el ancho sobrante se reparte entre
  // las columnas; cabe en el contenido útil de 1152 px que queda a 1280 px.
  const columns: TableColumn<PeriodoConTotales>[] = [
    {
      key: 'periodo',
      header: 'Período',
      priority: 1,
      sticky: 'left',
      widthPx: 224,
      sortValue: (row) => row.fecha_inicio,
      render: (row) => {
        const descripcion = formatPeriodDescription(row.descripcion, row.fecha_inicio, row.fecha_fin);
        return (
          <div className="flex flex-col justify-center gap-0.5 py-2 text-left">
            <span className="whitespace-nowrap font-semibold tabular-nums text-text">
              {formatPeriodRange(row.fecha_inicio, row.fecha_fin)}
            </span>
            <span className="block truncate text-xs text-text-muted" title={descripcion}>
              {descripcion}
            </span>
          </div>
        );
      },
    },
    {
      key: 'personas',
      header: 'Personas',
      priority: 1,
      align: 'right',
      hideOnMobile: true,
      widthPx: 80,
      nowrap: true,
      render: (row) => (
        <span className={`num ${Number(row.personas) > 0 ? 'text-text-secondary' : 'text-text-muted'}`}>
          {row.personas}
        </span>
      ),
      sortValue: (row) => row.personas,
    },
    {
      key: 'total_asignaciones',
      header: 'Asignaciones',
      priority: 1,
      align: 'right',
      hideOnMobile: true,
      widthPx: 124,
      nowrap: true,
      render: (row) => {
        const conDatos = Number(row.personas) > 0;
        return (
          <span className={`num ${conDatos ? 'text-success' : 'text-text-muted'}`}>
            {conDatos ? `+${formatMoney(row.total_asignaciones)}` : formatMoney(0)}
          </span>
        );
      },
      sortValue: (row) => aCentavos(row.total_asignaciones),
    },
    {
      key: 'total_deducciones',
      header: 'Deducciones',
      priority: 1,
      align: 'right',
      hideOnMobile: true,
      widthPx: 124,
      nowrap: true,
      render: (row) => {
        const conDatos = Number(row.personas) > 0;
        return (
          <span className={`num ${conDatos ? 'text-error' : 'text-text-muted'}`}>
            {conDatos ? `−${formatMoney(row.total_deducciones)}` : '—'}
          </span>
        );
      },
      sortValue: (row) => aCentavos(row.total_deducciones),
    },
    {
      key: 'total_neto',
      header: 'Neto',
      priority: 1,
      align: 'right',
      widthPx: 124,
      nowrap: true,
      render: (row) => (
        <span className={`num font-semibold ${Number(row.personas) > 0 ? 'text-text' : 'text-text-muted'}`}>
          {formatMoney(row.total_neto)}
        </span>
      ),
      sortValue: (row) => aCentavos(row.total_neto),
    },
    {
      key: 'costo_total',
      header: 'Costo total',
      priority: 1,
      align: 'right',
      hideOnMobile: true,
      widthPx: 124,
      nowrap: true,
      render: (row) => (
        <span className={`num ${Number(row.personas) > 0 ? 'text-text-secondary' : 'text-text-muted'}`}>
          {formatMoney(row.costo_total)}
        </span>
      ),
      sortValue: (row) => aCentavos(row.costo_total),
    },
    {
      key: 'estado',
      header: 'Estado',
      priority: 1,
      widthPx: 132,
      render: (row) => {
        const estado = row.estado as PeriodoEstado;
        return (
          <Badge tone={PERIODO_ESTADO_TONE[estado] ?? 'neutral'}>
            {PERIODO_ESTADO_LABEL[estado] ?? row.estado}
          </Badge>
        );
      },
      sortValue: (row) => row.estado,
    },
    {
      key: 'fecha_proceso',
      header: 'Procesado',
      priority: 1,
      widthPx: 132,
      nowrap: true,
      render: (row) =>
        row.fecha_proceso ? (
          <div className="flex flex-col leading-tight">
            <span className="tabular-nums text-text-secondary">{formatPeriodDate(row.fecha_proceso)}</span>
            <span className="tabular-nums text-xs text-text-muted">{formatPeriodTime(row.fecha_proceso)}</span>
          </div>
        ) : (
          <span className="text-text-muted">—</span>
        ),
      sortValue: (row) => row.fecha_proceso ?? '',
    },
    {
      key: 'acciones',
      header: 'Acciones',
      headerSrOnly: true,
      priority: 1,
      sticky: 'right',
      widthPx: 60,
      align: 'center',
      render: (row) => {
        const estado = row.estado as PeriodoEstado;
        const items: ActionMenuItem[] = [
          {
            label: 'Ver detalle',
            icon: Eye,
            onSelect: () => void handleVerDetalle(row),
          },
        ];
        if (estado === 'BORRADOR') {
          items.push({
            label: 'Procesar nómina',
            icon: Play,
            onSelect: () => void procesarPeriodo(row),
          });
        }
        if (estado === 'PROCESADO') {
          items.push({
            label: 'Registrar pago',
            icon: CreditCard,
            onSelect: () => void cargarDatosPago(row),
          });
        }
        // Acción contextual del estado final: permite seguir la cola sin
        // abrir antes el detalle completo del período.
        if (estado === 'PAGADO') {
          items.push({
            label: 'Ver correos',
            icon: Mail,
            onSelect: () => {
              setSelectedPeriod(row);
              setCorreoOpen(true);
            },
          });
        }
        if (estado !== 'PAGADO') {
          items.push({
            label: 'Anular período',
            icon: RotateCcw,
            danger: true,
            onSelect: () => {
              setSelectedPeriod(row);
              setAnularOpen(true);
            },
          });
        }
        const rango = formatPeriodRange(row.fecha_inicio, row.fecha_fin);
        return <ActionMenu items={items} label={`Acciones del período ${rango}`} />;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Períodos de nómina"
        description="Creación, procesamiento, pago y anulación de períodos de nómina."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Nuevo período
          </Button>
        }
      />

      {procesar409 && (
        <div className="rounded-lg border border-warning bg-warning-soft p-4 text-sm text-warning">
          <p>
            Este período tiene una pre-nómina sin confirmar. Confírmala o elimínala antes de procesar.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              type="button"
              onClick={() => {
                setProcesar409(null);
                void navigate(ROUTES.payrollPreNomina);
              }}
              variant="secondary"
              size="sm"
            >
              <ArrowRight className="mr-1.5 h-3.5 w-3.5" />
              Abrir borrador de pre-nómina
            </Button>
            <Button
              type="button"
              onClick={() => setProcesar409(null)}
              variant="secondary"
              size="sm"
            >
              Cerrar
            </Button>
          </div>
        </div>
      )}


      <motion.div
        variants={staggerContainer(0.05)}
        initial="hidden"
        animate="show"
        className="space-y-5"
      >
        <motion.div variants={fadeUpItem}>
          <ResponsiveTable
            columns={columns}
            rows={periods}
            rowKey={(r) => r.id}
            caption="Historial de períodos de nómina"
            loading={loading}
            emptyMessage="No hay períodos registrados."
            emptyVariant="periodo"
            emptyAction={
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Crear período
              </Button>
            }
            onRowClick={(r) => void handleVerDetalle(r)}
            fixedLayout
            footer={
              <>
                <span>{loading ? 'Cargando períodos…' : `${periods.length} períodos`}</span>
              </>
            }
          />
        </motion.div>
      </motion.div>

      {/* Modal Crear Periodo */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Crear nuevo período de nómina"
        description="Configura las fechas y frecuencia del período. El estado inicial será BORRADOR."
        size="md"
        footer={
          <>
            <Button
              type="button"
              disabled={actionBusy}
              onClick={() => setCreateOpen(false)}
              variant="secondary"
              size="md"
            >
              Cancelar
            </Button>
            <Button state={actionBusy ? 'loading' : 'idle'} onClick={handleCreate}>
              Crear período
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {createError && (
            <div className="rounded-lg border border-error bg-error-soft p-3 text-sm text-error">
              {createError}
            </div>
          )}

          <Select
            name="frecuencia"
            label="Frecuencia"
            value={frecuencia}
            onChange={(val) => setFrecuencia(val as 'SEMANAL' | 'QUINCENAL' | 'MENSUAL')}
            options={[
              { value: 'QUINCENAL', label: 'Quincenal' },
              { value: 'MENSUAL', label: 'Mensual' },
              { value: 'SEMANAL', label: 'Semanal' },
            ]}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              type="date"
              name="fechaInicio"
              label="Fecha de inicio"
              value={fechaInicio}
              onChange={(val) => setFechaInicio(val)}
              required
            />
            <Input
              type="date"
              name="fechaFin"
              label="Fecha de fin"
              value={fechaFin}
              onChange={(val) => setFechaFin(val)}
              required
            />
          </div>

          <Input
            name="descripcion"
            label="Descripción u observación (opcional)"
            placeholder="Ej: Primera quincena de noviembre"
            value={descripcion}
            onChange={(val) => setDescripcion(val)}
          />
        </form>
      </Modal>


      {/* Modal Ver Detalle de Periodo */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={`Período: ${selectedPeriod?.frecuencia ?? ''} (${formatPeriodRange(selectedPeriod?.fecha_inicio, selectedPeriod?.fecha_fin)})`}
        description={selectedPeriod?.descripcion || 'Detalle del período y recibos generados.'}
        size="lg"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-muted">Estado actual:</span>
              <Badge
                tone={
                  selectedPeriod
                    ? PERIODO_ESTADO_TONE[selectedPeriod.estado as PeriodoEstado] ?? 'neutral'
                    : 'neutral'
                }
              >
                {selectedPeriod
                  ? PERIODO_ESTADO_LABEL[selectedPeriod.estado as PeriodoEstado] ?? selectedPeriod.estado
                  : '—'}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedPeriod?.estado === 'BORRADOR' && (
                <Button
                  state={actionBusy ? 'loading' : 'idle'}
                  onClick={handleProcesar}
                >
                  <Play className="mr-1.5 h-4 w-4" />
                  Procesar nómina
                </Button>
              )}

              {selectedPeriod?.estado === 'PROCESADO' && (
                <>
                  <Button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setAnularOpen(true)}
                    variant="danger"
                    size="md"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Anular a borrador
                  </Button>
                  <Button
                    state={actionBusy ? 'loading' : 'idle'}
                    onClick={handleAbrirPago}
                  >
                    <CreditCard className="mr-1.5 h-4 w-4" />
                    Pagar período
                  </Button>
                </>
              )}

              {selectedPeriod?.estado === 'PAGADO' && (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setCorreoOpen(true)}
                >
                  <Mail className="mr-1.5 h-4 w-4" />
                  Ver correos
                </Button>
              )}

              {(selectedPeriod?.estado === 'PROCESADO' ||
                selectedPeriod?.estado === 'PAGADO') && (
                <Button onClick={handleAbrirReporte}>
                  <FileText className="mr-1.5 h-4 w-4" />
                  Ver reporte final
                </Button>
              )}

              <Button
                type="button"
                onClick={() => setDetailOpen(false)}
                variant="secondary"
                size="md"
              >
                Cerrar
              </Button>
            </div>
          </div>
        }
      >
        {selectedPeriod && (
          <div className="mb-5 rounded-xl border border-border bg-surface p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Avance del período
            </p>
            <PeriodTimeline
              estado={selectedPeriod.estado as PeriodoEstado}
              fechaProceso={selectedPeriod.fecha_proceso ? formatPeriodDate(selectedPeriod.fecha_proceso) : null}
            />
          </div>
        )}
        <ReporteFinalPeriodo
          periodo={selectedPeriod}
          resumen={resumen}
          recibos={periodReceipts}
          cargando={detailLoading || resumenLoading}
          pdfBusyId={pdfBusyId}
          onDescargarPdf={(recibo) => void handleDescargarPdf(recibo)}
        />
      </Modal>

      {/* Reporte final del período ya emitido (PROCESADO o PAGADO) */}
      <Modal
        open={reporteOpen}
        onClose={() => setReporteOpen(false)}
        title="Reporte final de la nómina"
        description="Resumen definitivo del período emitido. Puedes imprimirlo o guardarlo como PDF desde el navegador."
        size="lg"
        footer={
          <>
            <Button
              type="button"
              onClick={() => setReporteOpen(false)}
              variant="secondary"
              size="md"
            >
              Cerrar
            </Button>
            <Button onClick={handleImprimirReporte}>
              <Printer className="mr-1.5 h-4 w-4" />
              Imprimir / guardar PDF
            </Button>
          </>
        }
      >
        <ReporteFinalPeriodo
          periodo={selectedPeriod}
          resumen={resumen}
          recibos={periodReceipts}
          cargando={detailLoading || resumenLoading}
          pdfBusyId={pdfBusyId}
          onDescargarPdf={(recibo) => void handleDescargarPdf(recibo)}
          imprimible
        />
      </Modal>

      {/* Modal Pagar Periodo */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Registrar pago del período"
        description="Marca los recibos como pagados, revisa el correo que se enviará y corrige destinatarios antes de confirmar."
        size="lg"
        footer={
          <>
            <Button
              type="button"
              disabled={actionBusy}
              onClick={() => setPayOpen(false)}
              variant="secondary"
              size="md"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="pago-periodo-form"
              state={actionBusy ? 'loading' : 'idle'}
            >
              Guardar correos y pagar
            </Button>
          </>
        }
      >
        <form id="pago-periodo-form" onSubmit={handlePagar} className="space-y-4">
          {payError && (
            <div className="rounded-lg border border-error bg-error-soft p-3 text-sm text-error">
              {payError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              type="date"
              name="fechaPago"
              label="Fecha de pago"
              value={fechaPago}
              onChange={(val) => setFechaPago(val)}
              required
            />

            <Select
              name="metodoPago"
              label="Método de pago"
              value={metodoPago}
              onChange={(val) => setMetodoPago(val as 'TRANSFERENCIA' | 'PAGO_MOVIL' | 'EFECTIVO' | 'CHEQUE')}
              options={[
                { value: 'TRANSFERENCIA', label: 'Transferencia bancaria' },
                { value: 'PAGO_MOVIL', label: 'Pago móvil' },
                { value: 'EFECTIVO', label: 'Efectivo' },
                { value: 'CHEQUE', label: 'Cheque' },
              ]}
            />
          </div>

          <Input
            name="referenciaPago"
            label="Referencia o comprobante (opcional)"
            placeholder="Ej: TRANSF-849201"
            value={referenciaPago}
            onChange={(val) => setReferenciaPago(val)}
          />

          <section className="rounded-xl border border-border bg-surface-soft p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text">Vista previa del correo</h3>
              {previewLoading && (
                <span className="text-xs text-text-muted">Actualizando…</span>
              )}
            </div>
            {previewError ? (
              <p className="mt-3 rounded-lg border border-error bg-error-soft px-3 py-2 text-xs text-error">
                {previewError}
              </p>
            ) : correoPreview ? (
              <div className="mt-3 space-y-2">
                <span className="block text-xs text-text-muted">Asunto</span>
                <p className="break-words text-sm font-medium text-text">
                  {correoPreview.asunto}
                </p>
                <span className="block text-xs text-text-muted">Mensaje</span>
                <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-surface p-3 font-sans text-sm leading-relaxed text-text-secondary">
                  {correoPreview.texto}
                </pre>
              </div>
            ) : (
              <p className="mt-3 text-sm text-text-muted">Cargando vista previa…</p>
            )}
          </section>

          <section className="rounded-xl border border-border bg-surface-soft p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-text">Destinatarios</h3>
                <p className="text-xs leading-relaxed text-text-muted">
                  Deja el campo vacío para conservar el correo registrado. Los cambios se guardan
                  al confirmar el pago.
                </p>
              </div>
              <Badge tone="neutral">{periodReceipts.length} recibos</Badge>
            </div>
            {periodReceipts.length === 0 ? (
              <p className="mt-3 text-sm text-text-muted">
                No hay recibos cargados para mostrar los destinatarios.
              </p>
            ) : (
              <div className="mt-3 max-h-64 space-y-3 overflow-y-auto pr-1">
                {periodReceipts.map((recibo) => {
                  const nombre = [recibo.primer_nombre, recibo.primer_apellido]
                    .filter(Boolean)
                    .join(' ');
                  const valor = edicionesCorreo[recibo.persona_id] ?? '';
                  const invalido = valor.length > 0 && !isValidEmail(valor);
                  return (
                    <Input
                      key={recibo.id}
                      name={`correo-${recibo.id}`}
                      label={`Correo de ${nombre || 'empleado/a'}`}
                      type="email"
                      value={valor}
                      onChange={(texto) =>
                        setEdicionesCorreo((actuales) => ({
                          ...actuales,
                          [recibo.persona_id]: texto,
                        }))
                      }
                      error={invalido ? 'Correo no válido' : null}
                      maxLength={120}
                    />
                  );
                })}
              </div>
            )}
          </section>
        </form>
      </Modal>

      {/* Seguimiento de la cola después del pago */}
      <Modal
        open={correoOpen}
        onClose={() => setCorreoOpen(false)}
        title="Correos del período"
        description="Estado real de la cola de envío. El proveedor configurado y el worker determinan cuándo se entregan."
        size="lg"
        footer={
          <Button onClick={() => setCorreoOpen(false)}>Cerrar</Button>
        }
      >
        {selectedPeriod && <SeguimientoCorreos periodoId={selectedPeriod.id} />}
      </Modal>

      {/* Modal Confirmar Anular Periodo */}
      <Modal
        open={anularOpen}
        onClose={() => setAnularOpen(false)}
        title="¿Anular período a borrador?"
        description="Esta acción eliminará todos los recibos calculados y revertirá cuotas de préstamos y novedades a su estado previo para que puedan recalcularse. Esta acción no se puede deshacer."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              disabled={actionBusy}
              onClick={() => setAnularOpen(false)}
              variant="secondary"
              size="md"
            >
              Cancelar
            </Button>
            <Button
              state={actionBusy ? 'loading' : 'idle'}
              onClick={handleAnular}
            >
              Sí, anular período
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          El período volverá al estado <strong>BORRADOR</strong>.
        </p>
      </Modal>

      {/* Modal Resumen tras Procesar */}
      {processSummary && (
        <Modal
          open={Boolean(processSummary)}
          onClose={() => setProcessSummary(null)}
          title="Resumen del Procesamiento de Nómina"
          description="Se ha completado el cálculo de recibos del período."
          size="md"
          footer={
            <Button onClick={() => setProcessSummary(null)}>
              Entendido
            </Button>
          }
        >
          <motion.div
            variants={staggerContainer(0.05)}
            initial="hidden"
            animate="show"
            className="grid grid-cols-2 gap-4"
          >
            <motion.div variants={fadeUpItem} className="rounded-xl border border-border bg-surface-soft p-4">
              <span className="text-xs text-text-muted uppercase">Recibos generados</span>
              <p className="mt-1 text-2xl font-bold text-text">
                <AnimatedNumber value={processSummary.recibosCount} />
              </p>
            </motion.div>
            <motion.div variants={fadeUpItem} className="rounded-xl border border-border bg-surface-soft p-4">
              <span className="text-xs text-text-muted uppercase">Total asignaciones</span>
              <p className="mt-1 text-2xl font-bold text-success">
                +<AnimatedNumber value={processSummary.totalAsignaciones} format={(v) => formatMoney(v)} />
              </p>
            </motion.div>
            <motion.div variants={fadeUpItem} className="rounded-xl border border-border bg-surface-soft p-4">
              <span className="text-xs text-text-muted uppercase">Total deducciones</span>
              <p className="mt-1 text-2xl font-bold text-error">
                −<AnimatedNumber value={processSummary.totalDeducciones} format={(v) => formatMoney(v)} />
              </p>
            </motion.div>
            <motion.div variants={fadeUpItem} className="rounded-xl border border-border bg-surface-soft p-4">
              <span className="text-xs text-text-muted uppercase">Neto a pagar</span>
              <p className="mt-1 text-2xl font-bold text-accent">
                <AnimatedNumber value={processSummary.montoTotal} format={(v) => formatMoney(v)} />
              </p>
            </motion.div>
          </motion.div>
        </Modal>
      )}
    </div>
  );
}
