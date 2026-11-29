import type { ReactNode } from 'react';
import { cn } from '../../../utils';
import { Button, type ButtonProps } from './Button';

export type IconButtonSize = 'xs' | 'sm' | 'md';

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'fullWidth' | 'size'> {
  /** Texto accesible obligatorio: el botón solo muestra un icono. */
  label: string;
  icon: ReactNode;
  size?: IconButtonSize;
}

const squareClasses: Record<IconButtonSize, string> = {
  xs: 'h-8 w-8 px-0',
  sm: 'h-9 w-9 px-0',
  md: 'h-11 w-11 px-0',
};

/** Botón de icono con la misma paleta, altura y radio que `Button`. */
export function IconButton({ label, icon, size = 'sm', className, title, ...props }: IconButtonProps) {
  return (
    <Button
      {...props}
      size={size}
      aria-label={props['aria-label'] ?? label}
      title={title ?? label}
      className={cn(squareClasses[size], className)}
    >
      {icon}
    </Button>
  );
}
