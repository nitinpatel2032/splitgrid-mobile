import * as SecureStore from 'expo-secure-store';
import { isAppMenuName, resolveLastMenuPath, type AppMenuPath } from './navigationRoutes';

const LAST_MENU_KEY = 'splitgrid.last-menu.v1';

export async function saveLastMenu(menu: string): Promise<void> {
  if (!isAppMenuName(menu)) return;
  try {
    await SecureStore.setItemAsync(LAST_MENU_KEY, menu, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (error) {
    console.warn('Unable to remember the last menu:', error);
  }
}

export async function getLastMenuPath(usageMode?: string): Promise<AppMenuPath> {
  try {
    return resolveLastMenuPath(await SecureStore.getItemAsync(LAST_MENU_KEY), usageMode);
  } catch (error) {
    console.warn('Unable to restore the last menu:', error);
    return resolveLastMenuPath(null, usageMode);
  }
}