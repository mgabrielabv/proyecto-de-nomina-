import { motion, useReducedMotion } from 'framer-motion';
import { DURATION, EASE } from '../../../constants';
import { cn } from '../../../utils';

export interface SwitchProps {
  name: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

// Interruptor accesible: role=switch + aria-checked. Solo se anima la
// translación del botón (transform); el color de la pista cambia por clases.
export function Switch({
  name,
  label,
  description,
  checked,
  onChange,
  disabled = false,
  className,
}: SwitchProps) {
  const reduce = useReducedMotion();
  const boton = (
    <motion.button
      id={name}
      name={name}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      whileTap={reduce || disabled ? undefined : { scale: 0.96 }}
      transition={{ duration: DURATION.fast, ease: EASE.out }}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
        disabled && 'cursor-not-allowed opacity-60',
        checked ? 'border-transparent bg-accent' : 'border-border bg-surface-soft',
      )}
    >
      <motion.span
        aria-hidden
        className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow-card"
        initial={false}
        animate={{ x: checked ? 20 : 0, opacity: 1 }}
        transition={{ duration: DURATION.fast, ease: EASE.out }}
      />
    </motion.button>
  );

  return (
    <div className={cn('flex items-start gap-3', className)}>
      {boton}
      <label htmlFor={name} className="min-w-0 cursor-pointer">
        <span className="block text-sm leading-6 text-text-secondary">{label}</span>
        {description && (
          <span className="block text-xs leading-relaxed text-text-muted">{description}</span>
        )}
      </label>
    </div>
  );
}
