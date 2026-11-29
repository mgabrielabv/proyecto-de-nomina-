import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes } from 'react';
import { buttonVariants, contentSwapVariants, successCheckVariants } from '../../../animations/variants';
import { useLowEndDevice } from '../../../hooks';
import { cn } from '../../../utils';
import { Spinner } from './Spinner';

export type ButtonState = 'idle' | 'loading' | 'success';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onAnimationStart' | 'onDrag' | 'onDragEnd' | 'onDragStart'> {
  state?: ButtonState;
  size?: ButtonSize;
  variant?: ButtonVariant;
  fullWidth?: boolean;
  successLabel?: string;
  shimmer?: boolean;
}

const sizeClasses: Record<ButtonSize, string> = {
  xs: 'h-8 px-2.5 text-xs',
  sm: 'h-9 px-3 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-[15px]',
};

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'border border-transparent bg-accent text-accent-text hover:bg-accent-hover',
  secondary: 'border border-border bg-surface-soft text-text-secondary hover:border-border-strong hover:text-text',
  success: 'border border-success bg-success-soft text-success hover:border-success',
  danger: 'border border-error bg-error-soft text-error hover:border-error',
};

// Evita el aviso de useLayoutEffect al renderizar en servidor (tests estáticos).
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function Button(props: ButtonProps) {
  const {
    state = 'idle',
    size = 'md',
    variant = 'primary',
    fullWidth = false,
    successLabel = 'Listo',
    shimmer = true,
    className,
    children,
    disabled,
    style,
    ...restProps
  } = props;
  const reduce = useReducedMotion();
  const lowEnd = useLowEndDevice();
  const skipMotion = reduce || lowEnd;
  const isBusy = state === 'loading';
  const interactive = state === 'idle' && !disabled && !skipMotion;
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const [minWidth, setMinWidth] = useState<number | undefined>(undefined);

  useIsomorphicLayoutEffect(() => {
    if (state === 'idle' && innerRef.current && !fullWidth) {
      setMinWidth(innerRef.current.offsetWidth + 2);
    }
  }, [children, state, fullWidth, successLabel]);

  return (
    <motion.button
      {...restProps}
      variants={buttonVariants}
      initial={false}
      whileHover={interactive ? 'hover' : undefined}
      whileTap={interactive ? 'tap' : undefined}
      disabled={disabled || isBusy}
      aria-live="polite"
      aria-busy={isBusy || undefined}
      style={{ ...(style || {}), minWidth: !fullWidth && minWidth ? `${minWidth}px` : undefined }}
      className={cn(
        'group relative inline-flex items-center justify-center overflow-hidden rounded-button font-medium tracking-tight transition-colors duration-200',
        state === 'success' ? variantClasses.success : variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        (disabled || isBusy) && 'cursor-default opacity-90',
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {state === 'loading' && (
          <motion.span
            key="loading"
            variants={contentSwapVariants}
            initial="hidden"
            animate="show"
            exit="exit"
            className="flex items-center justify-center gap-2.5"
          >
            <Spinner />
            {children}
          </motion.span>
        )}
        {state === 'success' && (
          <motion.span
            key="success"
            variants={contentSwapVariants}
            initial="hidden"
            animate="show"
            exit="exit"
            className="flex items-center gap-2"
          >
            <motion.span variants={successCheckVariants} initial="hidden" animate="show">
              <Check className="h-[18px] w-[18px]" strokeWidth={2.5} aria-hidden />
            </motion.span>
            {successLabel}
          </motion.span>
        )}
        {state === 'idle' && (
          <motion.span
            key="idle"
            ref={innerRef}
            variants={contentSwapVariants}
            initial="hidden"
            animate="show"
            exit="exit"
            className="flex items-center justify-center gap-2"
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
