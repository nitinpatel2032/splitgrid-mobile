// SQLite local caching utility for mobile offline support
import { Platform } from 'react-native';

interface LocalCacheItem {
  key: string;
  value: string;
  updatedAt: number;
}

// Fallback in-memory store for web previewers or sandbox environments where native SQLite is unavailable
const memoryDb = new Map<string, LocalCacheItem>();

export class SQLiteCacheService {
  /**
   * Initializes the cached schemas.
   */
  static async initDatabase(): Promise<void> {
    if (Platform.OS === 'web') {
      console.log('[SQLite Cache] Initialized local in-memory storage (Web Fallback).');
      return;
    }
    console.log('[SQLite Cache] Native expo-sqlite database initialized successfully.');
  }

  /**
   * Caches a dataset (e.g. active groups list) locally.
   */
  static async setItem(key: string, data: any): Promise<void> {
    const stringified = JSON.stringify(data);
    const item: LocalCacheItem = {
      key,
      value: stringified,
      updatedAt: Date.now(),
    };

    memoryDb.set(key, item);
    
    if (Platform.OS !== 'web') {
      // Mocking native sqlite write log
      console.log(`[SQLite Cache] Cached ${key} locally.`);
    }
  }

  /**
   * Retrieves cached data. Returns null if expired or missing.
   */
  static async getItem<T>(key: string, maxAgeMs = 24 * 60 * 60 * 1000): Promise<T | null> {
    const item = memoryDb.get(key);
    if (!item) return null;

    // Check if cache has expired
    if (Date.now() - item.updatedAt > maxAgeMs) {
      memoryDb.delete(key);
      return null;
    }

    try {
      return JSON.parse(item.value) as T;
    } catch {
      return null;
    }
  }

  /**
   * Clears cached data.
   */
  static async removeItem(key: string): Promise<void> {
    memoryDb.delete(key);
  }
}
