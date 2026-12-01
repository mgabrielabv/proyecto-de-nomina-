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
import { EmailStatusBadge } from '../../components/ui/EmailStatusBadge';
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
  EmailService,
  CORREO_ESTADOS,
  CORREO_TIPOS,
  progresoEmails,
  type EmailEstado,
  type EmailEstadoServicio,
  type EmailItem,
  type EmailResumen,
  type EmailTipo,
} from '../../features/emails';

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

// Centro de emails de la outbox. El worker del backend avanza solo; esta
// pantalla solo consulta, reintenta y muestra el estado real, sin marcar nada
// como enviado desde el navegador.
export function EmailsPage() {
  const pushToast = useToastStore((s) => s.push);
  const reduce = useReducedMotion();

  const [estado, setEstado] = useState<'' | EmailEstado>('');
  const [tipo, setTipo] = useState<'' | EmailTipo>('');
  const [busqueda, setBusqueda] = useState('');
  const [soloFallidos, setSoloFallidos] = useState(false);

  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [total, setTotal] = useState(0);
  const [resumen, setResumen] = useState<EmailResumen | null>(null);
  const [servicio, setServicio] = useState<EmailEstadoServicio | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [detalle, setDetalle] = useState<EmailItem | null>(null);

  const cargar = useCallback(
    async (offset = 0, anexar = false) => {
      setLoading(true);
      try {
        const [listado, datos, estadoServicio] = await Promise.all([
          EmailService.listar({
            tipo: tipo || null,
            estado: soloFallidos ? 'FALLIDO' : estado || null,
            busqueda: busqueda.trim(),
            limite: LIMITE,
            offset,
          }),
          EmailService.resumen(),
          EmailService.estado(),
        ]);
        setEmails((actuales) =>
          anexar
            ? [...actuales, ...listado.emails.filter(
                (email) => !actuales.some((existente) => existente.id === email.id),
              )]
            : listado.emails,
        );
        setTotal(listado.total);
        setResumen(datos);
        setServicio(estadoServicio);
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : 'No se pudo cargar la cola de emails.',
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
      const resultado = await EmailService.procesar({});
      pushToast(
        `Emails: ${resultado.enviados} enviados, ${resultado.fallidos} fallidos, ${resultado.pendientes} pendientes.`,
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

  const reenviar = async (email: EmailItem) => {
    setBusy(true);
    try {
      await EmailService.reenviar(email.id);
      pushToast('El email volvió a la cola de envío.', 'success');
      await refresh();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'No se pudo reenviar el email.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const columns = useMemo<TableColumn<EmailItem>[]>(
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
        render: (row) => <EmailStatusBadge estado={row.estado} />,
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
              aria-label={`Ver detalle del email a ${row.destinatario}`}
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
                aria-label={`Reenviar email a ${row.destinatario}`}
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
  const hayMas = emails.length < total;

  return (
    <motion.div
      variants={staggerContainer()}
      initial={reduce ? false : 'hidden'}
      animate="show"
      className="space-y-6"
    >
      <motion.div variants={fadeUpItem}>
        <PageHeader
          title="Centro de emails"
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
          <Progress value={progresoEmails(resumen) * 100} label="Emails procesados" />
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
              name="email estado"
              label="Estado"
              value={estado}
              onChange={(valor) => setEstado(valor as '' | EmailEstado)}
              options={estadoOptions}
              compact
            />
          </div>
          <div className="w-full sm:w-48">
            <Select
              name="email tipo"
              label="Tipo"
              value={tipo}
              onChange={(valor) => setTipo(valor as '' | EmailTipo)}
              options={tipoOptions}
              compact
            />
          </div>
          <div className="min-w-[220px] flex-1">
            <SearchInput
              name="busqueda emails"
              value={busqueda}
              onChange={setBusqueda}
              placeholder="Buscar por destinatario o asunto"
              ariaLabel="Buscar emails"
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
          rows={emails}
          rowKey={(row) => row.id}
          caption="Cola de emails de nómina"
          loading={loading}
          emptyTitle="Sin emails"
          emptyMessage="No hay mensajes que coincidan con los filtros seleccionados."
          footer={
            <div className="flex w-full items-center justify-between gap-2 px-3 text-xs text-text-muted">
              <span>
                {emails.length} de {total} mensajes
              </span>
              {hayMas && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void cargar(emails.length, true)}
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
        title="Detalle del email"
        description="Texto que se entregó o está pendiente de entrega."
        size="lg"
        footer={<Button onClick={() => setDetalle(null)}>Cerrar</Button>}
      >
        {detalle && (
          <div className="space-y-3 text-sm text-text-secondary">
            <div className="flex flex-wrap items-center gap-2">
              <EmailStatusBadge estado={detalle.estado} />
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
