import { create } from 'zustand';
import {
  CalendarCheck,
  Clock,
  ClipboardList,
  FileText,
  FileBarChart,
  Mail,
  PiggyBank,
  Layers,
  Briefcase,
  ShieldCheck,
  Receipt,
  UserPlus,
  UserRound,
  UserMinus,
  Users,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import { SecurityService, type MenuOption } from '../features/payroll/services';
import {
  GROUP_META_BY_ID,
  MENU_GROUP_MAP,
  NAV_GROUP_META,
  type NavGroupId,
  type NavGroupMeta,
} from '../constants/navGroups';
import type { NavItem } from '../constants';

export interface DynamicNavOption extends MenuOption {
  path: string;
  icon: LucideIcon;
}

export interface NavGroup extends NavGroupMeta {
  items: NavItem[];
}

// Mapa de opciones de menú a rutas del frontend. El servidor es la fuente de
// verdad: no se inyectan opciones que el backend no devolvió y una opción sin
// pantalla simplemente se omite del sidebar.
const MENU_ROUTE_MAP: Record<string, { path: string; icon: LucideIcon }> = {
  Periodos: { path: '/payroll/periodos', icon: CalendarCheck },
  Horas: { path: '/payroll/horas', icon: Clock },
  HorasExtras: { path: '/payroll/horas-extras', icon: Clock },
  Noveltyes: { path: '/payroll/novelties', icon: ClipboardList },
  Prestamos: { path: '/payroll/prestamos', icon: PiggyBank },
  Conceptos: { path: '/payroll/conceptos', icon: Layers },
  Cargos: { path: '/payroll/positions', icon: Briefcase },
  Afiliaciones: { path: '/payroll/afiliaciones', icon: ShieldCheck },
  MisRecibos: { path: '/payroll/mis-recibos', icon: Receipt },
  PrePayroll: { path: '/payroll/pre-payroll', icon: FileText },
  Personas: { path: '/payroll/people', icon: UserRound },
  Despidos: { path: '/payroll/terminations', icon: UserMinus },
  Reportes: { path: '/payroll/reportes', icon: FileBarChart },
  Emails: { path: '/payroll/emails', icon: Mail },
  registrar: { path: '/admin/registration', icon: UserPlus },
  'Registrar personas': { path: '/admin/registration', icon: UserPlus },
  Registro: { path: '/admin/registration', icon: UserPlus },
  Permisos: { path: '/admin/permissions', icon: ShieldCheck },
  Perfiles: { path: '/admin/perfiles', icon: Users },
  Usuarios: { path: '/admin/usuarios', icon: UserRound },
  Opciones: { path: '/admin/opciones', icon: SlidersHorizontal },
};

// Etiqueta visible distinta del nombre técnico de la opción. El nombre de la
// BD se conserva porque es la llave de los mapas de permisos.
const MENU_LABEL_MAP: Record<string, string> = {
  registrar: 'Registrar personas',
  HorasExtras: 'Horas extras',
  PrePayroll: 'Pre-nómina',
  Prestamos: 'Préstamos',
  Periodos: 'Períodos',
  MisRecibos: 'Mis recibos',
  Personas: 'Personas',
  Despidos: 'Despidos',
};

/** Agrupa las opciones del perfil en los grupos funcionales del riel. */
export function buildNavGroups(options: MenuOption[]): NavGroup[] {
  const byGroup = new Map<NavGroupId, Array<{ item: NavItem; order: number; arrival: number }>>();
  const ignoradas: string[] = [];

  options.forEach((opt, arrival) => {
    const config = MENU_ROUTE_MAP[opt.nombre];
    if (!config) {
      ignoradas.push(opt.nombre);
      return;
    }
    const mapping = MENU_GROUP_MAP[opt.nombre];
    const group = mapping?.group ?? 'otros';
    const list = byGroup.get(group) ?? [];
    list.push({
      item: {
        label: MENU_LABEL_MAP[opt.nombre] ?? opt.nombre,
        path: config.path,
        icon: config.icon,
        group,
      },
      order: mapping?.order ?? 99,
      arrival,
    });
    byGroup.set(group, list);
  });

  if (ignoradas.length > 0) {
    console.warn(
      '[menu] Opciones sin ruta en el frontend, se omiten del sidebar:',
      ignoradas.join(', '),
    );
  }

  return NAV_GROUP_META.map((meta) => {
    const entries = byGroup.get(meta.id);
    if (!entries || entries.length === 0) return null;
    const items = [...entries]
      .sort((a, b) => a.order - b.order || a.arrival - b.arrival)
      .map(({ item }) => item);
    return { ...GROUP_META_BY_ID[meta.id], items };
  }).filter((group): group is NavGroup => group !== null);
}

// El menú se pide por perfil activo, no por rol: 'Superusuario' y
// 'Administrador' comparten el rol 'superuser', y 'RRHH'/'GerenteRRHH'
// comparten 'rrhh'. Filtrar por rol mezclaba perfiles distintos y dejaba ver
// opciones que el perfil activo no tiene asignadas. El backend devuelve solo
// las opciones del perfil que se le manda.
//
// Caché por perfil: al cambiar de perfil se reutiliza la respuesta ya pedida
// y solo se vuelve a consultar al servidor cuando el llamador fuerza el
// refresco (por ejemplo, tras editar una opción en la administración).
const menuCache = new Map<number, { options: MenuOption[]; groups: NavGroup[] }>();

interface MenuState {
  options: MenuOption[];
  groups: NavGroup[];
  perfilId: number | null;
  loading: boolean;
  error: string | null;
  fetchMenu: (perfilId: number, force?: boolean) => Promise<void>;
  clearMenu: () => void;
}

export const useMenuStore = create<MenuState>((set) => ({
  options: [],
  groups: [],
  perfilId: null,
  loading: false,
  error: null,

  fetchMenu: async (perfilId, force = false) => {
    // Un refresco forzado (administración de opciones) invalida toda la caché:
    // el cambio pudo afectar a cualquier perfil del usuario, no solo al activo.
    if (force) {
      menuCache.clear();
    }

    const cached = menuCache.get(perfilId);
    if (cached && !force) {
      set({
        options: cached.options,
        groups: cached.groups,
        perfilId,
        loading: false,
        error: null,
      });
      return;
    }

    set({ options: [], groups: [], perfilId, loading: true, error: null });
    try {
      const rawOptions = await SecurityService.getMenuOptions(perfilId);
      const options = Array.isArray(rawOptions) ? [...rawOptions] : [];
      const groups = buildNavGroups(options);

      menuCache.set(perfilId, { options, groups });
      set((state) =>
        state.perfilId === perfilId ? { options, groups, loading: false } : state,
      );
    } catch (err) {
      set((state) =>
        state.perfilId === perfilId
          ? {
              options: [],
              groups: [],
              loading: false,
              error: err instanceof Error ? err.message : 'No se pudo cargar el menú',
            }
          : state,
      );
    }
  },

  clearMenu: () => {
    menuCache.clear();
    set({ options: [], groups: [], perfilId: null, loading: false, error: null });
  },
}));
