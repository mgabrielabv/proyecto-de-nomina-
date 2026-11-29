import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Eye, RefreshCw, RotateCcw, Send } from 'lucide-react';
import { staggerContainer, fadeUpItem } from '../../animations/variants';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Progress } from '../../components/ui/Progress';
import { Switch } from '../../components/ui/Switch';
import { SearchInput } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { CorreoEstadoBadge } from '../../components/ui/CorreoEstadoBadge';
import { ResponsiveTable, type TableColumn } from '../../components/ui/Table';
import {
  CORREO_ESTADO_LABEL,
  CORREO_TIPO_LABEL,
  LIMITS,
} from '../../constants';
import { usePolling } from '../../hooks';
import { useToastStore } from '../../store';
import { formatDateTime } from '../../utils';
import {
  CorreoService,
  CORREO_ESTADOS,
  CORREO_TIPOS,
  progresoCorreos,
  type CorreoEstado,
  type CorreoEstadoServicio,
  type CorreoItem,
  type CorreoResumen,
  type CorreoTipo,
} from '../../features/correos';

const LIMITE = 20;

const estadoOptions = [
  { value: '', label: 'Todos los estados' },
  ...CORREO_ESTADOS.map((valor) => ({
    value: valor,
    label: CORREO_ESTADO_LABEL[valor],
  })),
];

const tipoOptions = [
  { value: '', label: 'Todos los tipos' },
  ...CORREO_TIPOS.map((valor) => ({
    value: valor,
    label: CORREO_TIPO_LABEL[valor] ?? valor,
  })),
];

// Centro de correos de la outbox. El worker del backend avanza solo; esta
// pantalla solo consulta, reintenta y muestra el estado real, sin marcar nada
// como enviado desde el navegador.
export function CorreosPage() {
  const pushToast = useToastStore((s) => s.push);
  const reduce = useReducedMotion();

  const [estado, setEstado] = useState<'' | CorreoEstado>('');
  const [tipo, setTipo] = useState<'' | CorreoTipo>('');
  const [busqueda, setBusqueda] = useState('');
  const [soloFallidos, setSoloFallidos] = useState(false);

  const [correos, setCorreos] = useState<CorreoItem[]>([]);
  const [total, setTotal] = useState(0);
  const [resumen, setResumen] = useState<CorreoResumen | null>(null);
  const [servicio, setServicio] = useState<CorreoEstadoServicio | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [detalle, setDetalle] = useState<CorreoItem | null>(null);

  const cargar = useCallback(
    async (offset = 0, anexar = false) => {
      setLoading(true);
      try {
        const [listado, datos, estadoServicio] = await Promise.all([
          CorreoService.listar({
            tipo: tipo || null,
            estado: soloFallidos ? 'FALLIDO' : estado || null,
            busqueda: busqueda.trim(),
            limite: LIMITE,
            offset,
          }),
          CorreoService.resumen(),
          CorreoService.estado(),
        ]);
        setCorreos((actuales) =>
          anexar
            ? [...actuales, ...listado.correos.filter(
                (correo) => !actuales.some((existente) => existente.id === correo.id),
              )]
            : listado.correos,
        );
        setTotal(listado.total);
        setResumen(datos);
        setServicio(estadoServicio);
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : 'No se pudo cargar la cola de correos.',
          'error',
        );
      } finally {
        setLoading(false);
      }
    },
    [tipo, estado, busqueda, soloFallidos, pushToast],
  );

  // El sondeo no hace la carga inicial: la hace el efecto de filtros para no
  // duplicar peticiones al montar.
  const { refresh, pausado } = usePolling(() => cargar(0), {
    intervalMs: 8000,
    immediate: false,
  });

  useEffect(() => {
    void cargar(0);
  }, [cargar]);

  const procesarPendientes = async () => {
    setBusy(true);
    try {
      const resultado = await CorreoService.procesar({});
      pushToast(
        `Correos: ${resultado.enviados} enviados, ${resultado.fallidos} fallidos, ${resultado.pendientes} pendientes.`,
        resultado.fallidos > 0 ? 'warning' : 'success',
      );
      await refresh();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'No se pudo procesar la cola.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const reenviar = async (correo: CorreoItem) => {
    setBusy(true);
    try {
      await CorreoService.reenviar(correo.id);
      pushToast('El correo volvió a la cola de envío.', 'success');
      await refresh();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'No se pudo reenviar el correo.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const columns = useMemo<TableColumn<CorreoItem>[]>(
    () => [
      {
        key: 'destinatario',
        priority: 1,
        header: 'Destinatario',
        render: (row) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-text">{row.destinatario}</p>
            <p className="truncate text-xs text-text-muted">{row.asunto}</p>
          </div>
        ),
        sortValue: (row) => row.destinatario,
      },
      {
        key: 'tipo',
        priority: 1,
        header: 'Tipo',
        render: (row) => (
          <span className="text-text-secondary">
            {CORREO_TIPO_LABEL[row.tipo] ?? row.tipo}
          </span>
        ),
        sortValue: (row) => row.tipo,
      },
      {
        key: 'estado',
        priority: 1,
        header: 'Estado',
        render: (row) => <CorreoEstadoBadge estado={row.estado} />,
        sortValue: (row) => row.estado,
      },
      {
        key: 'referencia',
        priority: 2,
        header: 'Referencia',
        hideOnMobile: true,
        render: (row) => (
          <span className="text-xs text-text-secondary">
            {row.periodo_descripcion ||
              row.referencia_tipo ||
              row.persona_nombre ||
              '—'}
          </span>
        ),
      },
      {
        key: 'creado',
        priority: 2,
        header: 'Encolado',
        hideOnMobile: true,
        render: (row) => (
          <span className="tabular-nums text-xs text-text-secondary">
            {formatDateTime(row.creado_en)}
          </span>
        ),
        sortValue: (row) => row.creado_en,
      },
      {
        key: 'enviado',
        priority: 3,
        header: 'Entregado',
        hideOnMobile: true,
        render: (row) => (
          <span className="tabular-nums text-xs text-text-secondary">
            {formatDateTime(row.enviado_en)}
          </span>
        ),
      },
      {
        key: 'acciones',
        priority: 1,
        header: 'Acciones',
        headerSrOnly: true,
        nowrap: true,
        align: 'right',
        render: (row) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setDetalle(row)}
              aria-label={`Ver detalle del correo a ${row.destinatario}`}
            >
              <Eye className="h-4 w-4" />
            </Button>
            {row.estado === 'FALLIDO' && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void reenviar(row)}
                aria-label={`Reenviar correo a ${row.destinatario}`}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            )}
          </div>
        ),
      },
    ],
    [busy],
  );

  const totales = resumen?.totales;
  const hayMas = correos.length < total;

  return (
    <motion.div
      variants={staggerContainer()}
      initial={reduce ? false : 'hidden'}
      animate="show"
      className="space-y-6"
    >
      <motion.div variants={fadeUpItem}>
        <PageHeader
          title="Centro de correos"
          description="Cola de recibos y notificaciones. El estado se consulta al servidor; el envío lo ejecuta el worker con el proveedor configurado."
        />
      </motion.div>

      <motion.section
        variants={fadeUpItem}
        className="rounded-2xl border border-border bg-surface p-5 shadow-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-text">Estado del servicio</h2>
            <p className="text-xs leading-relaxed text-text-muted">
              Los mensajes se entregan solo con un proveedor configurado.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={servicio?.configurado ? 'success' : 'warning'}>
              {servicio?.proveedor ?? 'consultando…'}
            </Badge>
            <Badge tone={servicio?.workerActivo ? 'success' : 'neutral'}>
              {servicio?.workerActivo ? 'Worker activo' : 'Worker detenido'}
            </Badge>
          </div>
        </div>
        {servicio?.motivo && (
          <p className="mt-3 rounded-lg border border-warning bg-warning-soft px-3 py-2 text-xs leading-relaxed text-warning">
            {servicio.motivo}
          </p>
        )}
        <p className="mt-3 text-xs text-text-muted">
          Remitente: <span className="text-text-secondary">{servicio?.remitente || '—'}</span>
        </p>
        <div className="mt-4 max-w-xl">
          <Progress value={progresoCorreos(resumen) * 100} label="Correos procesados" />
        </div>
      </motion.section>

      <motion.section
        variants={fadeUpItem}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Resumen de la cola"
      >
        {CORREO_ESTADOS.map((valor) => (
          <div
            key={valor}
            className="rounded-xl border border-border bg-surface p-4 shadow-card"
          >
            <span className="block text-xs text-text-muted">
              {CORREO_ESTADO_LABEL[valor]}
            </span>
            <strong className="mt-1 block text-2xl tabular-nums text-text">
              {totales?.[valor] ?? 0}
            </strong>
          </div>
        ))}
      </motion.section>

      <motion.section
        variants={fadeUpItem}
        className="rounded-2xl border border-border bg-surface p-5 shadow-card"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-44">
            <Select
              name="correo estado"
              label="Estado"
              value={estado}
              onChange={(valor) => setEstado(valor as '' | CorreoEstado)}
              options={estadoOptions}
              compact
            />
          </div>
          <div className="w-full sm:w-48">
            <Select
              name="correo tipo"
              label="Tipo"
              value={tipo}
              onChange={(valor) => setTipo(valor as '' | CorreoTipo)}
              options={tipoOptions}
              compact
            />
          </div>
          <div className="min-w-[220px] flex-1">
            <SearchInput
              name="busqueda correos"
              value={busqueda}
              onChange={setBusqueda}
              placeholder="Buscar por destinatario o asunto"
              ariaLabel="Buscar correos"
              maxLength={LIMITS.searchQuery.max}
            />
          </div>
          <Switch
            name="solo fallidos"
            label="Solo fallidos"
            description="Atajo para revisar reintentos"
            checked={soloFallidos}
            onChange={setSoloFallidos}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="md"
              variant="secondary"
              onClick={() => void refresh()}
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Actualizar
            </Button>
            <Button
              type="button"
              size="md"
              disabled={busy || !totales || totales.PENDIENTE === 0}
              onClick={() => void procesarPendientes()}
            >
              <Send className="mr-1.5 h-4 w-4" />
              Enviar pendientes
            </Button>
          </div>
        </div>
        {pausado && (
          <p className="mt-3 text-xs text-text-muted">
            La pestaña no está visible: el sondeo está pausado y se mantiene el último estado.
          </p>
        )}
      </motion.section>

      <motion.section
        variants={fadeUpItem}
        className="rounded-2xl border border-border bg-surface shadow-card"
      >
        <ResponsiveTable
          columns={columns}
          rows={correos}
          rowKey={(row) => row.id}
          caption="Cola de correos de nómina"
          loading={loading}
          emptyTitle="Sin correos"
          emptyMessage="No hay mensajes que coincidan con los filtros seleccionados."
          footer={
            <div className="flex w-full items-center justify-between gap-2 px-3 text-xs text-text-muted">
              <span>
                {correos.length} de {total} mensajes
              </span>
              {hayMas && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void cargar(correos.length, true)}
                >
                  Cargar más
                </Button>
              )}
            </div>
          }
        />
      </motion.section>

      <Modal
        open={Boolean(detalle)}
        onClose={() => setDetalle(null)}
        title="Detalle del correo"
        description="Texto que se entregó o está pendiente de entrega."
        size="lg"
        footer={<Button onClick={() => setDetalle(null)}>Cerrar</Button>}
      >
        {detalle && (
          <div className="space-y-3 text-sm text-text-secondary">
            <div className="flex flex-wrap items-center gap-2">
              <CorreoEstadoBadge estado={detalle.estado} />
              <span className="text-xs text-text-muted">
                {CORREO_TIPO_LABEL[detalle.tipo] ?? detalle.tipo} · intentos: {detalle.intentos}
              </span>
            </div>
            <p className="break-words">
              <span className="text-text-muted">Para:</span> {detalle.destinatario}
            </p>
            <p className="break-words font-medium text-text">{detalle.asunto}</p>
            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-surface-soft p-4 font-sans text-sm leading-relaxed text-text-secondary">
              {detalle.cuerpo}
            </pre>
            {detalle.ultimo_error && (
              <p className="rounded-lg border border-error bg-error-soft px-3 py-2 text-xs text-error">
                {detalle.ultimo_error}
              </p>
            )}
          </div>
        )}
      </Modal>
    </motion.div>
  );
}
