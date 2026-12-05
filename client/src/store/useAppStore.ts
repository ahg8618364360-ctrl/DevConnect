import { create } from 'zustand';

interface AppState {
  manualRefreshCount: number;
  autoRefresh: boolean;
  rememberMe: boolean;
  authNotice: string | null;
  incrementRefreshCount: () => void;
  toggleAutoRefresh: () => void;
  setRememberMe: (value: boolean) => void;
  setAuthNotice: (message: string) => void;
  clearAuthNotice: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  manualRefreshCount: 0,
  autoRefresh: false,
  rememberMe: true,
  authNotice: null,
  incrementRefreshCount: () =>
    set((state) => ({ manualRefreshCount: state.manualRefreshCount + 1 })),
  toggleAutoRefresh: () => set((state) => ({ autoRefresh: !state.autoRefresh })),
  setRememberMe: (value) => set({ rememberMe: value }),
  setAuthNotice: (message) => set({ authNotice: message }),
  clearAuthNotice: () => set({ authNotice: null }),
}));
