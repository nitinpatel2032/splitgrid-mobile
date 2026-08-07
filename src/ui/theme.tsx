import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useThemeStore, type ThemeMode } from '../store/themeStore';

export const DARK_THEME = {
  background: '#0F0F1A', card: '#171725', cardElevated: '#1E1E30', border: '#292942',
  primary: '#6366F1', accent: '#14B8A6', text: '#F3F4F6', textMuted: '#9CA3AF',
  primarySoft: 'rgba(99,102,241,0.12)', primarySoftStrong: 'rgba(99,102,241,0.20)', primaryBorder: 'rgba(99,102,241,0.38)',
  success: '#10B981', warning: '#F59E0B', danger: '#EF4444', white: '#FFFFFF',
} as const;

export const LIGHT_THEME: Theme = {
  background: '#F6F7FB', card: '#FFFFFF', cardElevated: '#EEF0F7', border: '#D9DCE8',
  primary: '#0F766E', accent: '#0284C7', text: '#17211F', textMuted: '#667085',
  primarySoft: 'rgba(15,118,110,0.10)', primarySoftStrong: 'rgba(15,118,110,0.17)', primaryBorder: 'rgba(15,118,110,0.34)',
  success: '#059669', warning: '#D97706', danger: '#DC2626', white: '#FFFFFF',
};

export type Theme = { [Key in keyof typeof DARK_THEME]: string };
export const THEME: Theme = DARK_THEME;

interface ThemeContextValue {
  theme: Theme;
  mode: ThemeMode;
  resolvedMode: 'light' | 'dark';
  setMode: (mode: ThemeMode) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DARK_THEME,
  mode: 'system',
  resolvedMode: 'dark',
  setMode: async () => undefined,
});

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const { mode, hydrate, setMode } = useThemeStore();
  useEffect(() => { void hydrate(); }, [hydrate]);
  const resolvedMode = mode === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : mode;
  const theme = resolvedMode === 'light' ? LIGHT_THEME : DARK_THEME;
  const value = useMemo(() => ({ theme, mode, resolvedMode, setMode }), [theme, mode, resolvedMode, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(ThemeContext);
}

export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const { theme } = useAppTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}

export const UI = {
  pagePadding: 16, sectionGap: 16, cardRadius: 16,
  controlRadius: 10, tabBarHeight: 64,
} as const;

export const shadow = {
  shadowColor: '#000000', shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.24, shadowRadius: 8, elevation: 4,
} as const;

export const surfaceShadow = (theme: Theme) => ({
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: theme.background === LIGHT_THEME.background ? 0.08 : 0.18,
  shadowRadius: 8,
  elevation: 2,
});
