import {
  CalendarCheck,
  ClipboardList,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UserPlus,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { UserRole } from '../types';
import { ROUTES } from './routes';

// Grupos funcionales del menú. El backend sigue decidiendo qué opciones existen
// para el perfil activo; aquí solo se clasifican para mostrarlas ordenadas.
export const NAV_GROUP_IDS = [
  'operacion',
  'finanzas',
  'personal',
  'reportes',
  'accesos',
  'permisos',
  'otros',
] as const;

export type NavGroupId = (typeof NAV_GROUP_IDS)[number];

export const NAV_GROUPS: Array<{ id: NavGroupId; label: string }> = [
  { id: 'operacion', label: 'Operación' },
  { id: 'finanzas', label: 'Finanzas' },
  { id: 'personal', label: 'Personal' },
  { id: 'reportes', label: 'Reportes' },
  { id: 'accesos', label: 'Accesos' },
  { id: 'permisos', label: 'Permisos' },
  { id: 'otros', label: 'Otros' },
];

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  /** Grupo funcional al que pertenece la opción. Por defecto, 'otros'. */
  group?: NavGroupId;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
  roles: UserRole[];
}

// Cada sección corresponde a un subsistema (Nómina, Seguridad). Los paneles se
// deslizan entre ellos; dentro de cada panel las opciones se agrupan por
// función y el acordeón abre únicamente el grupo de la ruta activa.
export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'personal',
    label: 'Mi espacio',
    roles: ['user', 'superuser'],
    items: [
      { label: 'Inicio', path: ROUTES.dashboard, icon: LayoutDashboard, group: 'operacion' },
      { label: 'Mi perfil', path: ROUTES.profile, icon: UserRound, group: 'personal' },
      { label: 'Mis recibos', path: ROUTES.payslips, icon: Wallet, group: 'finanzas' },
      { label: 'Mi asistencia', path: ROUTES.attendance, icon: CalendarCheck, group: 'operacion' },
      { label: 'Mis solicitudes', path: ROUTES.requests, icon: ClipboardList, group: 'operacion' },
      { label: 'Configuración', path: ROUTES.settings, icon: Settings, group: 'otros' },
    ],
  },
  {
    id: 'registro',
    label: 'Gestión de personas',
    roles: ['rrhh'],
    items: [
      { label: 'Registrar personas', path: ROUTES.adminRegistration, icon: UserPlus, group: 'personal' },
      { label: 'Usuarios', path: ROUTES.adminUsuarios, icon: UserRound, group: 'accesos' },
    ],
  },
  {
    id: 'administracion',
    label: 'Administración',
    roles: ['superuser'],
    items: [
      { label: 'Panel general', path: ROUTES.adminHome, icon: ShieldCheck, group: 'operacion' },
      { label: 'Permisos', path: ROUTES.adminPermissions, icon: ShieldCheck, group: 'permisos' },
      { label: 'Perfiles', path: ROUTES.adminPerfiles, icon: Users, group: 'accesos' },
      { label: 'Usuarios', path: ROUTES.adminUsuarios, icon: UserRound, group: 'accesos' },
      { label: 'Opciones', path: ROUTES.adminOpciones, icon: Settings, group: 'otros' },
      { label: 'Registrar personas', path: ROUTES.adminRegistration, icon: UserPlus, group: 'personal' },
      // La nómina real vive en el subsistema Payroll, no en la maqueta.
      { label: 'Nómina', path: ROUTES.payrollPeriodos, icon: Wallet, group: 'finanzas' },
    ],
  },
];

// Grupo que corresponde a cada rol: se abre por defecto mientras no haya una
// ruta del menú que indique lo contrario.
export const ROLE_SECTION_ID: Record<UserRole, string> = {
  user: 'personal',
  rrhh: 'registro',
  superuser: 'administracion',
};
