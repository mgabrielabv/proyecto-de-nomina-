import { motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { DURATION, PERIODO_ESTADO_LABEL, type PeriodoEstado } from '../../../constants';
import { cn } from '../../../utils';

export interface PeriodTimelineProps {
  estado: PeriodoEstado;
  /** Fecha de procesamiento, cuando el backend la reporta. */
  fechaProceso?: string | null;
  className?: string;
}

const ETAPAS: PeriodoEstado[] = ['BORRADOR', 'PROCESADO', 'PAGADO'];

/**
 * Línea de tiempo del ciclo de un período. Las etapas ya cursadas se marcan
 * con un check y la actual con el borde de acento; no usa transparencias ni
 * desenfoque, y solo anima transform/opacity cuando se permite movimiento.
 */
export function PeriodTimeline({ estado, fechaProceso, className }: PeriodTimelineProps) {
  const reduce = useReducedMotion();
  const indiceActual = Math.max(0, ETAPAS.indexOf(estado));

  return (
    <ol className={cn('flex w-full items-start gap-2', className)} aria-label="Avance del período">
      {ETAPAS.map((etapa, index) => {
        const cursada = index < indiceActual;
        const actual = index === indiceActual;
        return (
          <li key={etapa} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
            <div className="flex w-full items-center">
              <span className="h-px flex-1 bg-border" aria-hidden />
              <motion.span
                initial={reduce ? false : { scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: reduce ? 0 : DURATION.base }}
                className={cn(
                  'grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-semibold',
                  cursada && 'border-accent bg-accent text-accent-text',
                  actual && 'border-accent bg-surface text-accent',
                  !cursada && !actual && 'border-border bg-surface-soft text-text-muted',
                )}
              >
                {cursada ? <Check className="h-4 w-4" aria-hidden /> : index + 1}
              </motion.span>
              <span className="h-px flex-1 bg-border" aria-hidden />
            </div>
            <span className={cn('text-[11px] font-semibold', actual ? 'text-text' : 'text-text-muted')}>
              {PERIODO_ESTADO_LABEL[etapa]}
            </span>
            {actual && etapa === 'PROCESADO' && fechaProceso && (
              <span className="text-[11px] tabular-nums text-text-muted">{fechaProceso}</span>
            )}
            {actual && (
              <span className="sr-only" role="status">
                Estado actual: {PERIODO_ESTADO_LABEL[etapa]}.
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
