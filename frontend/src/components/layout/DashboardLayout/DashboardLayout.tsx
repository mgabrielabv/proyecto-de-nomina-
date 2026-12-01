import { Suspense, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLocation, useNavigationType, useOutlet } from 'react-router-dom';
import { layoutVariants, pageVariants } from '../../../animations/variants';
import {
  PAGE_TITLES,
  SIDEBAR_PANEL_WIDTH,
  SIDEBAR_RAIL_WIDTH,
} from '../../../constants';
import { useCommandHotkeys, useIsMobile, useLowEndDevice } from '../../../hooks';
import { useUiStore } from '../../../store';
import { ErrorBoundary, RouteFallback } from '../../errors';
import { Drawer } from '../../ui/Drawer';
import { CommandPalette } from '../CommandPalette';
import { Sidebar } from '../Sidebar';
import { Topbar } from '../Topbar';

export interface DashboardLayoutProps {
  title: string;
}

export function DashboardLayout({ title }: DashboardLayoutProps) {
  const location = useLocation();
  const navType = useNavigationType();
  const outlet = useOutlet();
  const reduce = useReducedMotion();
  const lowEnd = useLowEndDevice();
  const isMobile = useIsMobile();
  const panelCollapsed = useUiStore((state) => state.panelCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const drawerOpen = useUiStore((state) => state.drawerOpen);
  const setDrawerOpen = useUiStore((state) => state.setDrawerOpen);
  const prevPathRef = useRef(location.pathname);
  useCommandHotkeys();

  // Una sola fuente para el título: la ruta actual.
  const routeTitle = PAGE_TITLES[location.pathname] ?? title;

  useEffect(() => {
    document.title = `${routeTitle} — Onyx`;
  }, [routeTitle]);

  useEffect(() => {
    if (prevPathRef.current !== location.pathname && navType !== 'POP') {
      window.scrollTo({ top: 0, left: 0, behavior: reduce ? 'auto' : 'smooth' });
    }
    prevPathRef.current = location.pathname;
  }, [location.pathname, navType, reduce]);

  // Cerrar el drawer al navegar en móvil.
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, setDrawerOpen]);

  const simple = lowEnd;
  const pageVariant = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.01 } }, exit: { opacity: 0, transition: { duration: 0.01 } } }
    : simple
      ? { hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } }, exit: { opacity: 0, transition: { duration: 0.15, ease: [0.4, 0, 1, 1] } } }
      : pageVariants;

  return (
    <div
      className="min-h-dvh bg-bg font-sans text-text"
      style={{
        ['--topbar-h' as string]: '4rem',
        ['--table-sticky-top' as string]: '4rem',
        ['--sidebar-w' as string]: `${SIDEBAR_RAIL_WIDTH + (panelCollapsed ? 0 : SIDEBAR_PANEL_WIDTH)}px`,
      }}
    >
      <motion.div
        variants={layoutVariants}
        initial={reduce ? false : 'hidden'}
        animate="show"
        className="relative flex min-h-dvh"
      >
        <Sidebar variant="desktop" collapsed={panelCollapsed} />
        <div className="flex min-h-dvh min-w-0 flex-1 flex-col transition-[padding-left] duration-300 ease-sidebar lg:pl-[var(--sidebar-w,64px)]">
          <Topbar
            title={routeTitle}
            panelCollapsed={panelCollapsed}
            onToggleSidebar={toggleSidebar}
            onOpenDrawer={() => setDrawerOpen(true)}
          />
          <main className="min-w-0 flex-1 bg-bg px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-[1680px]">
              <ErrorBoundary resetKey={location.pathname}>
                <Suspense fallback={<RouteFallback />}>
                  {/* La vista se monta de inmediato. Con AnimatePresence
                      mode="wait" el contenido nuevo esperaba a que terminara
                      el exit del anterior; si esa animación se interrumpía
                      (navegación rápida o StrictMode) el área quedaba en
                      opacity 0 con el sidebar ya resaltado. */}
                  <motion.div
                    key={location.pathname}
                    data-route={location.pathname}
                    variants={pageVariant}
                    initial={reduce ? false : 'hidden'}
                    animate="show"
                    className="min-h-[50vh] min-w-0 space-y-6"
                  >
                    {outlet}
                  </motion.div>
                </Suspense>
              </ErrorBoundary>
            </div>
          </main>
        </div>
      </motion.div>

      <Drawer
        open={drawerOpen && isMobile}
        title="Menú"
        onClose={() => setDrawerOpen(false)}
        side="left"
        width="min(320px, 92vw)"
        className="onyx-sidebar"
      >
        <Sidebar variant="mobile" onNavigate={() => setDrawerOpen(false)} />
      </Drawer>
      <CommandPalette />
    </div>
  );
}
