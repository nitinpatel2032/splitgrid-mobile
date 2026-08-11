import * as FileSystem from 'expo-file-system/legacy';

const cacheDirectory = `${FileSystem.documentDirectory}splitgrid-cache/`;

const fileFor = (key: string) =>
  `${cacheDirectory}${key.replace(/[^a-z0-9_-]/gi, '_')}.json`;

export async function writeOfflineCache(key: string, value: unknown): Promise<void> {
  try {
    const info = await FileSystem.getInfoAsync(cacheDirectory);
    if (!info.exists) await FileSystem.makeDirectoryAsync(cacheDirectory, { intermediates: true });
    await FileSystem.writeAsStringAsync(fileFor(key), JSON.stringify({ value, savedAt: new Date().toISOString() }));
  } catch (error) {
    console.warn(`Unable to write offline cache ${key}:`, error);
  }
}

export async function readOfflineCache<T>(key: string): Promise<T | null> {
  try {
    const info = await FileSystem.getInfoAsync(fileFor(key));
    if (!info.exists) return null;
    const parsed = JSON.parse(await FileSystem.readAsStringAsync(fileFor(key)));
    return parsed?.value ?? null;
  } catch {
    return null;
  }
}
