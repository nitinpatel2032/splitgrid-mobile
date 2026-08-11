import * as SecureStore from 'expo-secure-store';

const FORM_DEFAULTS_KEY = 'splitgrid.expense-form-defaults.v1';
const RECENT_ITEMS_KEY = 'splitgrid.recent-items.v1';
const GUIDE_PREFIX = 'splitgrid.guide-seen.';

export type ExpenseFormDefaults = {
  groupId?: string;
  category?: string;
  splitType?: 'EQUAL' | 'EXACT' | 'PERCENTAGE';
};

export type RecentItem = {
  type: string;
  id: string;
  groupId?: string;
  title: string;
  subtitle?: string;
  date?: string;
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const value = await SecureStore.getItemAsync(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, JSON.stringify(value), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (error) {
    console.warn('Unable to save usability preference:', error);
  }
}

export const getExpenseFormDefaults = () => readJson<ExpenseFormDefaults>(FORM_DEFAULTS_KEY, {});
export const saveExpenseFormDefaults = (value: ExpenseFormDefaults) => writeJson(FORM_DEFAULTS_KEY, value);

export const getRecentItems = () => readJson<RecentItem[]>(RECENT_ITEMS_KEY, []);
export async function rememberRecentItem(item: RecentItem): Promise<void> {
  const current = await getRecentItems();
  const next = [item, ...current.filter((entry) => !(entry.type === item.type && entry.id === item.id))].slice(0, 8);
  await writeJson(RECENT_ITEMS_KEY, next);
}

export const hasSeenGuide = async (guide: string) => (await SecureStore.getItemAsync(GUIDE_PREFIX + guide)) === '1';
export async function markGuideSeen(guide: string): Promise<void> {
  try { await SecureStore.setItemAsync(GUIDE_PREFIX + guide, '1'); } catch {}
}