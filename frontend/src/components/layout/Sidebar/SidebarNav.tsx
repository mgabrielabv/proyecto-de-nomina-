import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { ChevronLeft, ChevronRight, MenuIcon, RotateCw, Search, X } from 'lucide-react';
import { DURATION, EASE_SIDEBAR, NAV_GROUPS, NAV_SECTIONS } from '../../../constants';
import type { NavGroupId, NavItem, NavSection } from '../../../constants';
import { useMenuStore } from '../../../store';
import { cn } from '../../../utils';
import { SidebarItem } from './SidebarItem';

export interface SidebarNavProps {
  perfilId: number;
  layoutId: string;
  onNavigate?: () => void;
  className?: string;
  /** Tira de iconos en escritorio: sin acordeón ni búsqueda. */
  collapsed?: boolean;
}

// Fallback estático que se dibuja solo mientras llega la primera respuesta del
// servidor. Es el bloque común a todo usuario autenticado ("Mi espacio"): no
// incluye opciones de Seguridad ni de Nómina, porque el menú real depende del
// perfil activo y lo decide el backend.
const FALLBACK_SECTIONS: NavSection[] = NAV_SECTIONS.filter(
  (section) => section.id === 'personal',
);

// Desplazamiento del panel al entrar/salir: corto (24-32px) y combinado con
// fade, no el ancho completo del sidebar.
const PANEL_OFFSET = 28;
// Desplazamiento de cada fila en la entrada escalonada del panel.
const ROW_OFFSET = 10;
// Stagger de las filas del panel entrante: 18ms por fila, tope de 8.
const ROW_STAGGER = 0.018;
const ROW_STAGGER_MAX = 8;
// Duración del deslizamiento del panel (220-260ms) y de cada fila.
const PANEL_DURATION = 0.24;
const ROW_DURATION = 0.2;

type OpenGroups = Partial<Record<string, NavGroupId>>;
type GroupedItems = { id: NavGroupId; label: string; items: NavItem[] };

const openGroupsKey = (perfilId: number) => `onyx-sidebar-open-groups:${perfilId}`;

// sessionStorage puede estar deshabilitado (modo privado, cuotas, etc.). El
// acordeón debe seguir funcionando en memoria aunque no se pueda persistir.
const readOpenGroups = (perfilId: number): OpenGroups => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(openGroupsKey(perfilId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: OpenGroups = {};
    Object.entries(parsed).forEach(([key, value]) => {
      if (NAV_GROUPS.some((group) => group.id === value)) {
        result[key] = value as NavGroupId;
      }
    });
    return result;
  } catch {
    return {};
  }
};

const saveOpenGroups = (perfilId: number, value: OpenGroups) => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(openGroupsKey(perfilId), JSON.stringify(value));
  } catch {
    // Sin persistencia el estado en memoria es suficiente.
  }
};

const groupOf = (item: NavItem): NavGroupId => item.group ?? 'otros';

// Solo se devuelven los grupos con opciones reales para el perfil activo.
const groupItems = (items: NavItem[]): GroupedItems[] =>
  NAV_GROUPS.map(({ id, label }) => ({
    id,
    label,
    items: items.filter((item) => groupOf(item) === id),
  })).filter((group) => group.items.length > 0);

const normalizeText = (value: string) =>
  value
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

// Índice de la sección que contiene la ruta actual; 0 (panel principal)
// cuando la ruta no está en el menú.
const sectionForRoute = (sections: NavSection[], pathname: string): number =>
  Math.max(
    sections.findIndex((section) => section.items.some((item) => item.path === pathname)),
    0,
  );

// Grupo que debe quedar abierto según la ruta. Si la ruta no pertenece al menú
// (por ejemplo, el inicio), se abre el primer grupo del panel visible.
const openGroupForRoute = (
  sections: NavSection[],
  pathname: string,
): { sectionId: string; groupId: NavGroupId } | null => {
  const owner = sections.find((candidate) =>
    candidate.items.some((item) => item.path === pathname),
  );
  if (owner) {
    const item = owner.items.find((option) => option.path === pathname);
    if (item) return { sectionId: owner.id, groupId: groupOf(item) };
  }
  const visible = sections[sectionForRoute(sections, pathname)];
  const first = visible ? groupItems(visible.items)[0] : undefined;
  return visible && first ? { sectionId: visible.id, groupId: first.id } : null;
};

// Estados posicionales de cada panel. La posición codifica la dirección de
// la última navegación: al avanzar (Nómina -> Seguridad) el panel que queda
// atrás pasa a "left" y el nuevo entra desde "right"; al volver, lo inverso.
// Por eso no hace falta guardar la dirección en el estado. Con
// prefers-reduced-motion los paneles solo hacen fade, sin desplazamiento.
const panelVariants = (reduce: boolean): Variants => ({
  active: { opacity: 1, x: 0 },
  left: { opacity: 0, x: reduce ? 0 : -PANEL_OFFSET },
  right: { opacity: 0, x: reduce ? 0 : PANEL_OFFSET },
});

// Variantes de fila: el panel que llega a "active" entra con fade y un
// desplazamiento corto, escalonado por índice (máximo 8 filas).
const rowVariantsFor = (index: number, reduce: boolean): Variants => ({
  active: {
    opacity: 1,
    x: 0,
    transition: {
      duration: ROW_DURATION,
      delay: Math.min(index, ROW_STAGGER_MAX - 1) * ROW_STAGGER,
      ease: EASE_SIDEBAR,
    },
  },
  left: { opacity: 0, x: reduce ? 0 : -ROW_OFFSET, transition: { duration: DURATION.instant } },
  right: { opacity: 0, x: reduce ? 0 : ROW_OFFSET, transition: { duration: DURATION.instant } },
});

// Navegación por paneles con deslizamiento. El menú se arma desde
// Security/Menu/getOptions en el servidor, filtrado según el perfil activo
// del usuario. Los paneles siguen siendo los subsistemas (Nómina, Seguridad),
// pero dentro de cada panel las opciones se agrupan por función y solo el
// grupo de la ruta activa queda abierto. El acordeón se guarda en
// sessionStorage para conservarlo durante la sesión.
export function SidebarNav({
  perfilId,
  layoutId,
  onNavigate,
  className,
  collapsed = false,
}: SidebarNavProps) {
  const location = useLocation();
  const groupIdPrefix = useId();
  // useReducedMotion devuelve boolean | null; null significa "sin
  // preferencia declarada", que se trata como movimiento permitido.
  const reduce = useReducedMotion() ?? false;
  const dynamicSections = useMenuStore((state) => state.sections);
  const menuPerfilId = useMenuStore((state) => state.perfilId);
  const menuLoading = useMenuStore((state) => state.loading);
  const menuError = useMenuStore((state) => state.error);
  const fetchMenu = useMenuStore((state) => state.fetchMenu);

  useEffect(() => {
    void fetchMenu(perfilId);
  }, [fetchMenu, perfilId]);

  const hasDynamicOptions = menuPerfilId === perfilId && dynamicSections.length > 0;
  // Al cambiar de perfil, entre el render y el efecto que pide el menú hay un
  // instante en que las secciones todavía son del perfil anterior. Se trata
  // como "cargando" para mostrar el fallback genérico en vez del estado vacío.
  const menuPending = menuLoading || menuPerfilId !== perfilId;

  // Estados del menú:
  // - Cargando (o cambio de perfil en curso): fallback genérico para no parpadear.
  // - Con opciones del servidor: se usan esas, sin excepción.
  // - Sin opciones: estado vacío (el perfil no tiene opciones).
  // - Con error: mensaje y botón de reintento.
  const sections: NavSection[] = hasDynamicOptions
    ? dynamicSections
    : menuPending
      ? FALLBACK_SECTIONS
      : [];

  // Panel activo: 0 es el principal (Nómina), los siguientes son los
  // subpaneles (Seguridad). Con los datos reales del servidor el índice es
  // exactamente 'nomina' | 'seguridad'.
  const [activeIndex, setActiveIndex] = useState(() => sectionForRoute(sections, location.pathname));
  // Las transiciones solo se animan a partir del primer cambio de panel
  // disparado por el usuario: la carga inicial y la llegada del menú se
  // dibujan en su posición final, sin animación.
  const [canAnimate, setCanAnimate] = useState(false);
  const panelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  const [openGroups, setOpenGroups] = useState<OpenGroups>(() => readOpenGroups(perfilId));
  const [query, setQuery] = useState('');
  const lastRouteRef = useRef(location.pathname);

  // El índice visible siempre queda dentro del rango de secciones actuales:
  // el fallback de carga puede tener más paneles que el menú real.
  const activeIndexShown = sections.length > 0 ? Math.min(activeIndex, sections.length - 1) : 0;

  // Al cambiar de perfil se descarta la búsqueda anterior y se lee el estado
  // de acordeón guardado para ese perfil.
  useEffect(() => {
    setOpenGroups(readOpenGroups(perfilId));
    setQuery('');
  }, [perfilId]);

  useEffect(() => {
    panelRefs.current.forEach((panel, index) => {
      if (panel) panel.inert = index !== activeIndexShown;
    });
  }, [activeIndexShown, sections.length]);

  // Cambio de panel por interacción (enlace de cambio o Escape).
  const goToPanel = (index: number) => {
    const target = Math.min(Math.max(index, 0), Math.max(sections.length - 1, 0));
    setCanAnimate(true);
    setActiveIndex((current) => (current === target ? current : target));
  };

  // El panel se re-deriva de la ruta cuando llegan las secciones del servidor
  // o al navegar con atrás/adelante del navegador. Navegar con los ítems del
  // panel activo no cambia el índice, así que no re-dispara la animación.
  // Estas derivaciones no animan: canAnimate sigue en false hasta la
  // primera interacción.
  useEffect(() => {
    const target = sectionForRoute(sections, location.pathname);
    setActiveIndex((current) => (current === target ? current : target));
  }, [sections, location.pathname]);

  // La ruta manda: solo el grupo que contiene la opción activa queda abierto.
  // Los cambios del usuario se guardan en sessionStorage y se recuperan al
  // volver a la misma sección.
  useEffect(() => {
    const target = openGroupForRoute(sections, location.pathname);
    const routeChanged = lastRouteRef.current !== location.pathname;
    lastRouteRef.current = location.pathname;
    if (!target) return;
    setOpenGroups((current) => {
      // En la carga inicial se respeta lo que el usuario dejó abierto; si no
      // hay nada guardado para esa sección, se abre el grupo de la ruta.
      if (!routeChanged && current[target.sectionId]) return current;
      if (current[target.sectionId] === target.groupId) return current;
      const next: OpenGroups = { ...current, [target.sectionId]: target.groupId };
      saveOpenGroups(perfilId, next);
      return next;
    });
  }, [sections, location.pathname, perfilId]);

  const toggleGroup = (sectionId: string, groupId: NavGroupId) => {
    setOpenGroups((current) => {
      const next: OpenGroups = { ...current };
      if (next[sectionId] === groupId) delete next[sectionId];
      else next[sectionId] = groupId;
      saveOpenGroups(perfilId, next);
      return next;
    });
  };

  const allItems = useMemo(() => sections.flatMap((section) => section.items), [sections]);
  const showSearch = !collapsed && allItems.length > 8;
  const filteredItems = useMemo(() => {
    const normalized = normalizeText(query.trim());
    if (!normalized) return [];
    return allItems.filter((item) => normalizeText(item.label).includes(normalized));
  }, [allItems, query]);

  // Atajos '/' y Ctrl/Cmd+K. No se secuestra la-barra cuando el usuario está
  // escribiendo en otro campo; Escape limpia la búsqueda antes de cambiar panel.
  useEffect(() => {
    if (!showSearch) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));
      const ctrlK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
      if (ctrlK || (event.key === '/' && !typing)) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (event.key === 'Escape' && (query || document.activeElement === searchRef.current)) {
        event.preventDefault();
        setQuery('');
        searchRef.current?.blur();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showSearch, query]);

  // Escape vuelve al panel principal desde cualquier subpanel. Con búsqueda
  // activa, Escape la limpia y no cambia de panel.
  useEffect(() => {
    if (collapsed || query || activeIndexShown === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') goToPanel(0);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeIndexShown, sections.length, collapsed, query]);

  // Estado vacío / de error: nada que deslizar.
  const renderEstado = (titulo: string, descripcion: string, esError: boolean) => (
    <div className="rounded-xl border p-4 text-center">
      {esError ? (
        <RotateCw className="mx-auto mb-2 h-5 w-5 text-error" aria-hidden />
      ) : (
        <MenuIcon className="mx-auto mb-2 h-5 w-5 text-text-muted" aria-hidden />
      )}
      <p className="text-xs font-semibold text-text">{titulo}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{descripcion}</p>
      {esError && (
        <button
          type="button"
          onClick={() => void fetchMenu(perfilId, true)}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-soft px-3 py-1.5 text-[11px] font-medium text-text transition hover:border-border-strong hover:bg-surface"
        >
          <RotateCw className="h-3 w-3" />
          Reintentar
        </button>
      )}
    </div>
  );

  // Sin secciones (y sin carga en curso): estado vacío o de error.
  if (!menuPending && sections.length === 0) {
    return (
      <nav
        aria-label="Navegación principal"
        aria-busy={menuPending}
        className={cn('sidebar-scroll h-full overflow-y-auto px-3 py-4', className)}
      >
        {renderEstado(
          menuError ? 'Menú no disponible' : 'Sin opciones de menú',
          menuError ?? 'Tu perfil no tiene opciones de menú asignadas.',
          Boolean(menuError),
        )}
      </nav>
    );
  }

  const switchLinkClass =
    'flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-text-muted transition-colors duration-200 hover:bg-surface-soft hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface';

  const renderItem = (item: NavItem, keyPrefix: string, rowIndex?: number) => (
    <SidebarItem
      key={`${keyPrefix}-${item.path}`}
      item={item}
      layoutId={layoutId}
      onNavigate={() => {
        if (query) setQuery('');
        onNavigate?.();
      }}
      rowVariants={canAnimate && rowIndex !== undefined ? rowVariantsFor(rowIndex, reduce) : undefined}
      collapsed={collapsed}
    />
  );

  return (
    <nav
      aria-label="Navegación principal"
      aria-busy={menuPending}
      className={cn('flex h-full min-h-0 flex-col', className)}
    >
      {showSearch && (
        <div className="px-3 pb-1 pt-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar en el menú…"
              aria-label="Buscar en el menú"
              aria-keyshortcuts="/ Control+K"
              className="h-9 w-full rounded-xl border border-border bg-surface-soft pl-8 pr-9 text-xs text-text outline-none transition-colors placeholder:text-text-muted focus:border-accent focus:bg-surface focus-visible:ring-2 focus-visible:ring-accent/40"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-text-muted transition-colors hover:bg-surface hover:text-text"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-border px-1.5 py-0.5 font-sans text-[10px] text-text-muted">
                /
              </kbd>
            )}
          </div>
          {query && (
            <p className="px-1 pt-2 text-[11px] text-text-muted" aria-live="polite">
              {filteredItems.length === 1
                ? '1 resultado'
                : `${filteredItems.length} resultados`}
            </p>
          )}
        </div>
      )}

      {/* Búsqueda: aplanamos las opciones del perfil, sin inventar ninguna. */}
      {showSearch && query ? (
        <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto px-3 py-2">
          {filteredItems.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-[11px] text-text-muted">
              No hay opciones que coincidan con “{query}”.
            </p>
          ) : (
            <ul className="space-y-1">{filteredItems.map((item, index) => renderItem(item, 'search', index))}</ul>
          )}
        </div>
      ) : collapsed ? (
        /* Tira plegada: todos los iconos del perfil, separados por subsistema. */
        <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto py-2">
          {sections.map((section, index) => (
            <div key={section.id}>
              {index > 0 && (
                <div role="separator" className="mx-auto my-1.5 h-px w-8 bg-border" />
              )}
              <ul className="space-y-1 px-2">
                {section.items.map((item) => renderItem(item, `rail-${section.id}`))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        /* Viewport de los paneles: altura estable (flex-1 + overflow hidden),
           así el contenedor no salta aunque un panel tenga menos filas que el
           otro. Recorta los paneles inactivos mientras se deslizan. */
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {sections.map((section, index) => {
            const hidden = index !== activeIndexShown;
            const state = hidden ? (index < activeIndexShown ? 'left' : 'right') : 'active';
            const groups = groupItems(section.items);

            return (
              <motion.div
                key={section.id}
                initial={false}
                animate={state}
                variants={panelVariants(reduce)}
                transition={canAnimate ? { duration: PANEL_DURATION, ease: EASE_SIDEBAR } : { duration: 0 }}
                ref={(el) => {
                  panelRefs.current[index] = el;
                }}
                className={cn(
                  'absolute inset-0 flex flex-col',
                  hidden ? 'pointer-events-none' : 'pointer-events-auto',
                )}
              >
                {/* Encabezado del panel: dónde estoy. Misma altura y posición
                    en todos los paneles; hace crossfade junto con el panel. */}
                <h2 className="px-6 pb-2 pt-4 text-[13px] font-semibold text-text">
                  {section.label}
                </h2>

                <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4">
                  {groups.map((group, groupIndex) => {
                    const open = openGroups[section.id] === group.id;
                    const contentId = `${groupIdPrefix}-${section.id}-${group.id}`;
                    return (
                      <div key={group.id} className={cn(groupIndex > 0 && 'pt-2')}>
                        <button
                          type="button"
                          onClick={() => toggleGroup(section.id, group.id)}
                          aria-expanded={open}
                          aria-controls={contentId}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          <span className="flex-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                            {group.label}
                          </span>
                          <span className="rounded-full bg-surface-soft px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-text-muted">
                            {group.items.length}
                          </span>
                          <motion.span
                            animate={{ rotate: open ? 90 : 0 }}
                            transition={reduce ? { duration: 0 } : { duration: DURATION.fast, ease: EASE_SIDEBAR }}
                            className="grid h-4 w-4 place-items-center text-text-muted"
                          >
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                          </motion.span>
                        </button>
                        {open && (
                          <ul id={contentId} className="space-y-1 px-1 pt-1">
                            {group.items.map((item, rowIndex) =>
                              renderItem(item, `${section.id}-${group.id}`, rowIndex),
                            )}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Enlace de cambio: a dónde puedo ir. Zona fija bajo la lista, encima
          del bloque de usuario y separada por un borde sutil: no se desliza
          ni se reposiciona; solo cambian el texto y la dirección del chevron. */}
      {!collapsed && !query && sections.length > 1 && (
        <div className="border-t border-border px-3 py-2">
          {activeIndexShown === 0 ? (
            <button
              type="button"
              onClick={() => goToPanel(1)}
              aria-label={`Ir a ${sections[1]?.label}`}
              className={switchLinkClass}
            >
              <span className="h-[18px] w-[18px] shrink-0" />
              <span className="flex-1 truncate text-left">{sections[1]?.label}</span>
              <ChevronRight className="h-[18px] w-[18px] shrink-0" aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goToPanel(0)}
              aria-label={`Ir a ${sections[0]?.label}`}
              className={switchLinkClass}
            >
              <ChevronLeft className="h-[18px] w-[18px] shrink-0" aria-hidden />
              <span className="flex-1 truncate text-left">{sections[0]?.label}</span>
              <span className="h-[18px] w-[18px] shrink-0" />
            </button>
          )}
        </div>
      )}
    </nav>
  );
}
