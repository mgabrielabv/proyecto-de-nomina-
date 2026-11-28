import { useEffect, useState } from 'react';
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
import { useNavigate } from 'react-router-dom';
import { useToastStore } from '../../store';
import { ReporteFinalPeriodo } from '../../features/payroll/components/ReporteFinalPeriodo';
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

  const handleVerDetalle = async (periodo: PeriodoNomina) => {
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

  const handlePagar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeriod) return;
    setPayError(null);
    setActionBusy(true);
    try {
      const res = await PeriodService.pagar(
        selectedPeriod.id,
        fechaPago,
        metodoPago,
        referenciaPago || null,
        // Sin catálogo de cuentas bancarias todavía: null hace que el backend
        // use la cuenta principal activa. Ver Anexo D del prompt.
        null,
      );
      pushToast(`Período pagado con éxito (${res.recibosPagados} recibos actualizados)`, 'success');
      const cola = mensajeCorreosEnCola(res.encolados, res.omitidos);
      if (cola) pushToast(cola, 'info');
      setPayOpen(false);
      await loadPeriods();
      await handleVerDetalle({ ...selectedPeriod, estado: 'PAGADO' });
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

  // Anchos fijos de la tabla: 264 + 88 + 124×4 + 132 + 140 + 64 = 1184 px.
  // El panel se pliega automáticamente por debajo de 1500 px para que estas
  // nueve columnas quepan completas a 1280 y 1440 sin scroll horizontal.
  const columns: TableColumn<PeriodoConTotales>[] = [
    {
      key: 'periodo',
      header: 'Período',
      priority: 1,
      sticky: 'left',
      widthPx: 264,
      sortValue: (row) => row.fecha_inicio,
      render: (row) => {
        const descripcion = formatPeriodDescription(row.descripcion, row.fecha_inicio, row.fecha_fin);
        return (
          <div className="flex h-[55px] flex-col justify-center gap-0.5 text-left">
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
      widthPx: 88,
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
      widthPx: 140,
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
      headerClassName: '!px-0 !text-center !text-[10px] !tracking-normal',
      priority: 1,
      sticky: 'right',
      widthPx: 64,
      align: 'right',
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
            onSelect: () => {
              setSelectedPeriod(row);
              setPayOpen(true);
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
            <button
              type="button"
              onClick={() => {
                setProcesar409(null);
                void navigate(ROUTES.payrollPreNomina);
              }}
              className="h-9 rounded-button border border-border bg-surface-soft px-3 text-xs font-medium text-text-secondary hover:text-text"
            >
              <ArrowRight className="mr-1.5 h-3.5 w-3.5" />
              Abrir borrador de pre-nómina
            </button>
            <button
              type="button"
              onClick={() => setProcesar409(null)}
              className="h-9 rounded-button border border-border bg-surface-soft px-3 text-xs font-medium text-text-secondary hover:text-text"
            >
              Cerrar
            </button>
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
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setCreateOpen(false)}
              className="h-11 rounded-button border border-border bg-surface-soft px-4 text-sm font-medium text-text-secondary hover:text-text"
            >
              Cancelar
            </button>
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
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setAnularOpen(true)}
                    className="inline-flex h-11 items-center gap-1.5 rounded-button border border-error bg-error-soft px-4 text-sm font-medium text-error transition hover:bg-error-soft disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Anular a borrador
                  </button>
                  <Button
                    state={actionBusy ? 'loading' : 'idle'}
                    onClick={() => setPayOpen(true)}
                  >
                    <CreditCard className="mr-1.5 h-4 w-4" />
                    Pagar período
                  </Button>
                </>
              )}

              {(selectedPeriod?.estado === 'PROCESADO' ||
                selectedPeriod?.estado === 'PAGADO') && (
                <Button onClick={handleAbrirReporte}>
                  <FileText className="mr-1.5 h-4 w-4" />
                  Ver reporte final
                </Button>
              )}

              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                className="h-11 rounded-button border border-border bg-surface-soft px-4 text-sm font-medium text-text-secondary hover:text-text"
              >
                Cerrar
              </button>
            </div>
          </div>
        }
      >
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
            <button
              type="button"
              onClick={() => setReporteOpen(false)}
              className="h-11 rounded-button border border-border bg-surface-soft px-4 text-sm font-medium text-text-secondary hover:text-text"
            >
              Cerrar
            </button>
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
        description="Marca todos los recibos procesados como pagados registrando el método y fecha de pago."
        size="sm"
        footer={
          <>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setPayOpen(false)}
              className="h-11 rounded-button border border-border bg-surface-soft px-4 text-sm font-medium text-text-secondary hover:text-text"
            >
              Cancelar
            </button>
            <Button state={actionBusy ? 'loading' : 'idle'} onClick={handlePagar}>
              Confirmar pago
            </Button>
          </>
        }
      >
        <form onSubmit={handlePagar} className="space-y-4">
          {payError && (
            <div className="rounded-lg border border-error bg-error-soft p-3 text-sm text-error">
              {payError}
            </div>
          )}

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

          <Input
            name="referenciaPago"
            label="Referencia o comprobante (opcional)"
            placeholder="Ej: TRANSF-849201"
            value={referenciaPago}
            onChange={(val) => setReferenciaPago(val)}
          />

        </form>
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
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setAnularOpen(false)}
              className="h-11 rounded-button border border-border bg-surface-soft px-4 text-sm font-medium text-text-secondary hover:text-text"
            >
              Cancelar
            </button>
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
