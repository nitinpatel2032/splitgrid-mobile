import * as SecureStore from 'expo-secure-store';

const RECENT_FRIENDS_KEY = 'splitgrid.recent-group-friends.v1';
const LIMIT = 12;

export async function getRecentGroupFriendIds(): Promise<string[]> {
  try {
    const parsed = JSON.parse((await SecureStore.getItemAsync(RECENT_FRIENDS_KEY)) || '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

export async function rememberGroupFriends(friendIds: string[]): Promise<void> {
  if (!friendIds.length) return;
  const existing = await getRecentGroupFriendIds();
  const next = [...new Set([...friendIds, ...existing])].slice(0, LIMIT);
  try {
    await SecureStore.setItemAsync(RECENT_FRIENDS_KEY, JSON.stringify(next), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (error) {
    console.warn('Unable to remember recent group friends:', error);
  }
}