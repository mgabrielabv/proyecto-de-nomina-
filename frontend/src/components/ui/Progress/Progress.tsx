import { motion, useReducedMotion } from 'framer-motion';
import { DURATION, EASE } from '../../../constants';
import { cn } from '../../../utils';

export interface ProgressProps {
  /** Porcentaje 0..100. */
  value: number;
  label?: string;
  showLabel?: boolean;
  className?: string;
}

const limitar = (valor: number) =>
  Number.isFinite(valor) ? Math.min(100, Math.max(0, valor)) : 0;

// La barra se anima con scaleX, nunca con width: cambiar width fuerza
// recálculo de layout en cada fotograma. Con movimiento reducido se dibuja la
// posición final sin transición.
export function Progress({
  value,
  label = 'Progreso',
  showLabel = true,
  className,
}: ProgressProps) {
  const reduce = useReducedMotion();
  const porcentaje = limitar(value);
  const escala = porcentaje / 100;
  const comun = {
    role: 'progressbar' as const,
    'aria-label': label,
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': Math.round(porcentaje),
    className: cn('h-2 w-full overflow-hidden rounded-full bg-surface-soft', className),
  };

  return (
    <div className="space-y-1.5">
      <div {...comun}>
        {reduce ? (
          <div
            className="h-full w-full origin-left rounded-full bg-accent"
            style={{ transform: `scaleX(${escala})` }}
          />
        ) : (
          <motion.div
            className="h-full w-full origin-left rounded-full bg-accent"
            initial={false}
            animate={{ scaleX: escala, opacity: 1 }}
            transition={{ duration: DURATION.base, ease: EASE.out }}
          />
        )}
      </div>
      {showLabel && (
        <span className="block text-xs tabular-nums text-text-muted">
          {label}: {Math.round(porcentaje)}%
        </span>
      )}
    </div>
  );
}
