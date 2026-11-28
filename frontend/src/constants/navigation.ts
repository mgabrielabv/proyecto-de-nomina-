import type { LucideIcon } from 'lucide-react';
import type { NavGroupId } from './navGroups';

// El menú real lo devuelve el servidor para el perfil activo. Estas rutas son
// las pantallas compartidas que no dependen de una opción de menú.
export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  /** Grupo funcional al que pertenece la opción. Por defecto, 'otros'. */
  group?: NavGroupId;
}
