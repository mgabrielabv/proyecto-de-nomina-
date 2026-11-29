import {
  CalendarCheck,
  Wallet,
  Users,
  FileBarChart,
  ShieldCheck,
  Home,
  Layers,
  type LucideIcon,
} from 'lucide-react';

// Los grupos son funcionales, no subsistemas: el servidor decide qué opciones
// llegan y aquí solo se decide en qué riel y en qué orden se presentan.
export type NavGroupId =
  | 'mi-espacio'
  | 'operacion'
  | 'finanzas'
  | 'personal'
  | 'reportes'
  | 'seguridad'
  | 'otros';

export interface NavGroupMeta {
  id: NavGroupId;
  label: string;
  description: string;
  icon: LucideIcon;
}

// Orden fijo de arriba hacia abajo en el riel.
export const NAV_GROUP_META: NavGroupMeta[] = [
  { id: 'mi-espacio', label: 'Mi espacio', description: 'Tus recibos y tus datos', icon: Home },
  { id: 'operacion', label: 'Operación', description: 'Períodos, horas y novedades del día a día', icon: CalendarCheck },
  { id: 'finanzas', label: 'Finanzas', description: 'Pre-nómina, préstamos, conceptos y aportes', icon: Wallet },
  { id: 'personal', label: 'Personal', description: 'Personas y despidos', icon: Users },
  { id: 'reportes', label: 'Reportes', description: 'Consultas y reportes de pago', icon: FileBarChart },
  { id: 'seguridad', label: 'Seguridad', description: 'Accesos, perfiles y permisos', icon: ShieldCheck },
  { id: 'otros', label: 'Otros', description: 'Opciones sin grupo', icon: Layers },
];

// Nombre de opción del servidor -> grupo y orden dentro del grupo. Las llaves
// son las del backend y no se renombran: son parte de los permisos.
export const MENU_GROUP_MAP: Record<string, { group: NavGroupId; order: number }> = {
  Periodos: { group: 'operacion', order: 1 },
  Horas: { group: 'operacion', order: 2 },
  Novedades: { group: 'operacion', order: 3 },
  HorasExtras: { group: 'operacion', order: 4 },
  Correos: { group: 'operacion', order: 5 },

  PreNomina: { group: 'finanzas', order: 1 },
  Prestamos: { group: 'finanzas', order: 2 },
  Conceptos: { group: 'finanzas', order: 3 },
  Afiliaciones: { group: 'finanzas', order: 4 },
  Cargos: { group: 'finanzas', order: 5 },

  Personas: { group: 'personal', order: 1 },
  Despidos: { group: 'personal', order: 2 },

  Reportes: { group: 'reportes', order: 1 },
  MisRecibos: { group: 'mi-espacio', order: 1 },

  registrar: { group: 'seguridad', order: 1 },
  'Registrar personas': { group: 'seguridad', order: 1 },
  Registro: { group: 'seguridad', order: 1 },
  Usuarios: { group: 'seguridad', order: 2 },
  Perfiles: { group: 'seguridad', order: 3 },
  Permisos: { group: 'seguridad', order: 4 },
  Opciones: { group: 'seguridad', order: 5 },
};

export const GROUP_META_BY_ID: Record<NavGroupId, NavGroupMeta> = Object.fromEntries(
  NAV_GROUP_META.map((meta) => [meta.id, meta]),
) as Record<NavGroupId, NavGroupMeta>;
