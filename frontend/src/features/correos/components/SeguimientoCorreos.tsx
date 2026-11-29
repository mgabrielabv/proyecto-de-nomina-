import { useEffect, useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CorreoEstadoBadge } from '../../../components/ui/CorreoEstadoBadge';
import { Progress } from '../../../components/ui/Progress';
import { CORREO_ESTADO_LABEL, CORREO_TIPO_LABEL } from '../../../constants';
import { usePolling } from '../../../hooks';
import { useToastStore } from '../../../store';
import { formatPeriodDate } from '../../../utils';
import { CorreoService, progresoCorreos } from '../services/correoService';
import type {
  CorreoEstadoServicio,
  CorreoItem,
  CorreoResumen,
  CorreoTipo,
} from '../types/correo';

export interface SeguimientoCorreosProps {
  periodoId?: string | null;
  personaId?: string | null;
  tipo?: CorreoTipo | null;
  /** Para reenviar solo algunos mensajes (por ejemplo, los de un despido). */
  correoIds?: string[];
  titulo?: string;
  intervaloMs?: number;
}

const ESTADOS = ['PENDIENTE', 'ENVIANDO', 'ENVIADO', 'FALLIDO'] as const;

const fechaCorta = (valor: string | null) =>
  valor ? formatPeriodDate(valor.slice(0, 10)) : '—';

// Panel reutilizable: el worker avanza solo, pero el usuario necesita ver el
// estado sin recargar. Se monta solo cuando la pantalla quiere sondear.
export function SeguimientoCorreos({
  periodoId = null,
  personaId = null,
  tipo = null,
  correoIds,
  titulo = 'Seguimiento de correos',
  intervaloMs = 8000,
}: SeguimientoCorreosProps) {
  const [resumen, setResumen] = useState<CorreoResumen | null>(null);
  const [correos, setCorreos] = useState<CorreoItem[]>([]);
  const [servicio, setServicio] = useState<CorreoEstadoServicio | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pushToast = useToastStore((s) => s.push);

  const cargar = async () => {
    try {
      const [datos, listado] = await Promise.all([
        CorreoService.resumen(periodoId),
        CorreoService.listar({ periodoId, personaId, tipo, limite: 12 }),
      ]);
      setResumen(datos);
      setCorreos(listado.correos);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo consultar la cola de correos.');
    }
  };

  const { refresh, pausado } = usePolling(cargar, { intervalMs: intervaloMs });

  useEffect(() => {
    let vivo = true;
    CorreoService.estado()
      .then((datos) => {
        if (vivo) setServicio(datos);
      })
      .catch(() => {
        // El seguimiento funciona aunque el estado del proveedor falle: lo
        // importante es el estado real de cada mensaje en la outbox.
      });
    return () => {
      vivo = false;
    };
  }, []);

  const procesar = async () => {
    setBusy(true);
    try {
      const resultado = await CorreoService.procesar({
        periodoId,
        ids: correoIds?.length ? correoIds : null,
      });
      pushToast(
        `Correos: ${resultado.enviados} enviados, ${resultado.fallidos} fallidos, ${resultado.pendientes} pendientes.`,
        resultado.fallidos > 0 ? 'warning' : 'success',
      );
      await refresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'No se pudo procesar la cola.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const totales = resumen?.totales;
  const total = totales
    ? ESTADOS.reduce((suma, estado) => suma + totales[estado], 0)
    : 0;
  const hayPendientes = correos.some(
    (correo) => correo.estado === 'PENDIENTE' || correo.estado === 'FALLIDO',
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm leading-6 text-text-secondary">{titulo}</p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          state={busy ? 'loading' : 'idle'}
          onClick={() => void refresh()}
        >
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Actualizar
        </Button>
      </div>

      {servicio && !servicio.configurado && (
        <p className="rounded-lg border border-warning bg-warning-soft px-3 py-2 text-xs leading-relaxed text-warning">
          El proveedor <strong>{servicio.proveedor}</strong> no está configurado. Los mensajes
          seguirán en cola hasta configurar un proveedor real.
        </p>
      )}
      {error && (
        <p className="rounded-lg border border-error bg-error-soft px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}

      <Progress value={progresoCorreos(resumen) * 100} label="Correos procesados" />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ESTADOS.map((estado) => (
          <div
            key={estado}
            className="rounded-xl border border-border bg-surface-soft px-3 py-2"
          >
            <span className="block text-xs text-text-muted">{CORREO_ESTADO_LABEL[estado]}</span>
            <strong className="mt-0.5 block text-lg tabular-nums text-text">
              {totales?.[estado] ?? 0}
            </strong>
          </div>
        ))}
      </div>

      {correos.length > 0 ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {correos.map((correo) => (
            <li key={correo.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-text">
                  {correo.persona_nombre || CORREO_TIPO_LABEL[correo.tipo] || correo.tipo}
                </p>
                <p className="truncate text-xs text-text-muted">
                  {correo.destinatario} · {fechaCorta(correo.enviado_en ?? correo.creado_en)}
                  {correo.ultimo_error ? ` · ${correo.ultimo_error}` : ''}
                </p>
              </div>
              <CorreoEstadoBadge estado={correo.estado} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-border bg-surface-soft px-3 py-4 text-center text-sm text-text-muted">
          Todavía no hay correos en cola para esta selección.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          disabled={busy || !hayPendientes}
          onClick={() => void procesar()}
        >
          <Send className="mr-1.5 h-4 w-4" />
          Enviar ahora
        </Button>
        <span className="text-xs text-text-muted">
          {pausado
            ? 'Sondeo pausado: la pestaña no está visible.'
            : `${total} mensaje${total === 1 ? '' : 's'} en la cola · sondeo automático`}
        </span>
      </div>
    </div>
  );
}
