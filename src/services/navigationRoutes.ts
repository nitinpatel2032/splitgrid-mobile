export const APP_MENU_NAMES = ['dashboard', 'friends', 'analytics', 'contracts', 'activity', 'quick_split'] as const;
export type AppMenuName = typeof APP_MENU_NAMES[number];
export type AppMenuPath = '/(tabs)/dashboard' | '/(tabs)/friends' | '/(tabs)/analytics' | '/(tabs)/contracts' | '/(tabs)/activity' | '/bill-splitter';

const menuNames = new Set<string>(APP_MENU_NAMES);
export const isAppMenuName = (value: string): value is AppMenuName => menuNames.has(value);

export const menuPath = (menu: AppMenuName): AppMenuPath => menu === 'quick_split' ? '/bill-splitter' : (`/(tabs)/${menu}` as AppMenuPath);
export const usageModeMenu = (mode?: string): AppMenuName => mode === 'personal_spending' ? 'analytics' : mode === 'contractor' ? 'contracts' : mode === 'quick_split' ? 'quick_split' : 'dashboard';
export const resolveLastMenuPath = (saved: string | null | undefined, usageMode?: string): AppMenuPath => menuPath(saved && isAppMenuName(saved) ? saved : usageModeMenu(usageMode));