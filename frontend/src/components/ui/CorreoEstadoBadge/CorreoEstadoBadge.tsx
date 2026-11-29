import { Badge } from '../Badge';
import {
  CORREO_ESTADO_LABEL,
  CORREO_ESTADO_TONE,
  type CorreoEstadoFront,
} from '../../../constants';
import { cn } from '../../../utils';

export interface CorreoEstadoBadgeProps {
  estado: string;
  className?: string;
}

// El backend puede agregar estados nuevos; no se inventa una etiqueta: se
// muestra el valor crudo con tono neutro y se avisa al lector de pantalla.
const normalizar = (estado: string): CorreoEstadoFront | null =>
  estado === 'PENDIENTE' ||
  estado === 'ENVIANDO' ||
  estado === 'ENVIADO' ||
  estado === 'FALLIDO'
    ? estado
    : null;

export function CorreoEstadoBadge({ estado, className }: CorreoEstadoBadgeProps) {
  const conocido = normalizar(estado);
  return (
    <Badge
      tone={conocido ? CORREO_ESTADO_TONE[conocido] : 'neutral'}
      className={cn('tabular-nums', className)}
    >
      {conocido ? CORREO_ESTADO_LABEL[conocido] : estado || 'Sin estado'}
    </Badge>
  );
}
