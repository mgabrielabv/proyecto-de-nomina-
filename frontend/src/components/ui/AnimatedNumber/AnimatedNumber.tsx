import { motion, useReducedMotion } from 'framer-motion';
import { countUpVariants } from '../../../animations/variants';
import { useAnimatedCounter, useLowEndDevice } from '../../../hooks';
import { formatNumber } from '../../../utils';

export interface AnimatedNumberProps {
  /** Los importes del backend llegan como texto decimal; se animan como número. */
  value: number | string;
  format?: (value: number) => string;
  className?: string;
  duration?: number;
}

export function AnimatedNumber({
  value,
  format = formatNumber,
  className,
  duration,
}: AnimatedNumberProps) {
  const reduce = useReducedMotion();
  const lowEnd = useLowEndDevice();
  const skip = reduce || lowEnd;
  const numeric = typeof value === 'number' ? value : Number(value);
  const target = Number.isFinite(numeric) ? numeric : 0;
  const animated = useAnimatedCounter(target, duration);
  const displayed = skip ? target : animated;

  return (
    <motion.span
      variants={countUpVariants}
      initial={skip ? false : 'hidden'}
      animate={skip ? undefined : 'show'}
      className={className}
    >
      {format(displayed)}
    </motion.span>
  );
}
