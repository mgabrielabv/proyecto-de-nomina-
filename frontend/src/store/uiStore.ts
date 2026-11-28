import { create } from 'zustand';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../features/dashboard/services';
import type { AppNotification } from '../types';

const PANEL_KEY = 'onyx:ui:panel';

// El panel arranca plegado por debajo de 1500 px para que la tabla de Períodos
// (1184 px) quepa sin scroll horizontal a 1280 y 1440. La preferencia
// explícita del usuario gana siempre.
const readPanelCollapsed = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(PANEL_KEY);
    if (raw !== null) return raw === 'true';
    return window.matchMedia('(max-width: 1499px)').matches;
  } catch {
    return false;
  }
};

const savePanelCollapsed = (value: boolean) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PANEL_KEY, String(value));
  } catch {
    // Sin persistencia el estado en memoria es suficiente.
  }
};

interface UiState {
  /** Panel contextual plegado: el riel de 64 px sigue visible. */
  panelCollapsed: boolean;
  drawerOpen: boolean;
  commandOpen: boolean;
  notifications: AppNotification[];
  toggleSidebar: () => void;
  setDrawerOpen: (open: boolean) => void;
  setCommandOpen: (open: boolean) => void;
  loadNotifications: () => Promise<void>;
  markAllRead: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
}

export const useUiStore = create<UiState>((set) => ({
  panelCollapsed: readPanelCollapsed(),
  drawerOpen: false,
  commandOpen: false,
  notifications: [],
  toggleSidebar: () =>
    set((state) => {
      const panelCollapsed = !state.panelCollapsed;
      savePanelCollapsed(panelCollapsed);
      return { panelCollapsed };
    }),
  setDrawerOpen: (open) => set({ drawerOpen: open }),
  setCommandOpen: (open) => set({ commandOpen: open }),
  loadNotifications: async () => set({ notifications: await fetchNotifications() }),
  markAllRead: async () => {
    await markAllNotificationsRead();
    set((state) => ({ notifications: state.notifications.map((item) => ({ ...item, read: true })) }));
  },
  markRead: async (id) => {
    await markNotificationRead(id);
    set((state) => ({ notifications: state.notifications.map((item) => (item.id === id ? { ...item, read: true } : item)) }));
  },
}));
