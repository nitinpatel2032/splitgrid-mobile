import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';
const THEME_MODE_KEY = 'splitgrid.theme-mode.v1';

interface ThemeState {
  mode: ThemeMode;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setMode: (mode: ThemeMode) => Promise<void>;
}

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'system',
  hydrated: false,
  hydrate: async () => {
    if (get().hydrated) return;
    const stored = await SecureStore.getItemAsync(THEME_MODE_KEY).catch(() => null);
    set({ mode: isThemeMode(stored) ? stored : 'system', hydrated: true });
  },
  setMode: async (mode) => {
    set({ mode, hydrated: true });
    await SecureStore.setItemAsync(THEME_MODE_KEY, mode);
  },
}));
