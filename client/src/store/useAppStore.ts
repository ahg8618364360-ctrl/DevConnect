import { create } from 'zustand';

interface AppState {
  manualRefreshCount: number;
  autoRefresh: boolean;
  incrementRefreshCount: () => void;
  toggleAutoRefresh: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  manualRefreshCount: 0,
  autoRefresh: false,
  incrementRefreshCount: () =>
    set((state) => ({ manualRefreshCount: state.manualRefreshCount + 1 })),
  toggleAutoRefresh: () => set((state) => ({ autoRefresh: !state.autoRefresh })),
}));
