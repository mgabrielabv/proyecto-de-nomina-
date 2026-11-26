import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { skeletonGroupVariants } from '../../../animations/variants';
import { useLowEndDevice, usePageVisibility } from '../../../hooks';
import { cn } from '../../../utils';

export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  const reduce = useReducedMotion();
  const lowEnd = useLowEndDevice();
  const visible = usePageVisibility();
  const shimmer = !reduce && !lowEnd && visible;

  return (
    <motion.span
      aria-hidden
      className={cn('relative block overflow-hidden rounded-lg bg-surface-soft', className)}
      style={!shimmer ? { opacity: 0.7 } : undefined}
    >
      {shimmer && (
        <span aria-hidden className="skeleton-shimmer absolute inset-0" />
      )}
    </motion.span>
  );
}

export function SkeletonGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={skeletonGroupVariants} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  );
}
