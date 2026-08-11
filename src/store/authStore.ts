import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

const SESSION_KEY = 'splitgrid.session.v1';
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  username?: string;
  phone?: string;
  defaultCurrency: string;
  avatarUrl?: string;
  upiId?: string;
  notificationPreferences?: {
    expenseCreated: boolean;
    settlementLogged: boolean;
    groupInvites: boolean;
    friendRequests: boolean;
    messages: boolean;
    contractActivity: boolean;
    paymentReminders: boolean;
  };
  defaultSplitMethod?: 'equal' | 'exact' | 'percentage' | 'shares' | 'adjustment';
  usageMode?: 'group_expenses' | 'personal_spending' | 'contractor' | 'quick_split' | 'everything';
  platformRole?: 'owner' | 'support' | 'analyst';
}

type StoredSession = {
  user: UserProfile;
  accessToken: string;
  refreshToken: string;
};

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (user: UserProfile, accessToken: string, refreshToken: string) => void;
  logout: () => void;
  hydrate: () => Promise<void>;
  setLoading: (loading: boolean) => void;
}

let hydrationPromise: Promise<void> | null = null;

const persistSession = (session: StoredSession) => {
  void SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  }).catch((error) => console.warn('Unable to persist login session:', error));
};

const clearPersistedSession = () => {
  void SecureStore.deleteItemAsync(SESSION_KEY)
    .catch((error) => console.warn('Unable to clear login session:', error));
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: true,

  login: (user, accessToken, refreshToken) => {
    set({ user, accessToken, refreshToken, isAuthenticated: true, isLoading: false });
    persistSession({ user, accessToken, refreshToken });
  },

  logout: () => {
    clearPersistedSession();
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },

  hydrate: async () => {
    if (hydrationPromise) return hydrationPromise;
    hydrationPromise = (async () => {
      try {
        set({ isLoading: true });
        const storedValue = await SecureStore.getItemAsync(SESSION_KEY);
        if (!storedValue) {
          set({ isLoading: false });
          return;
        }
        const stored = JSON.parse(storedValue) as StoredSession;
        if (!stored.refreshToken) throw new Error('Stored session is incomplete');
        try {
          const response = await axios.post(`${API_BASE_URL}/auth/refresh-token`, {
            refreshToken: stored.refreshToken,
          });
          const { accessToken, refreshToken, user } = response.data.data;
          get().login(user, accessToken, refreshToken);
        } catch (error: any) {
          if (error.response) throw error;
          // Keep the encrypted local session while offline. It will refresh after reconnecting.
          set({
            user: stored.user,
            accessToken: stored.accessToken || null,
            refreshToken: stored.refreshToken,
            isAuthenticated: true,
            isLoading: false,
          });
        }
      } catch {
        clearPersistedSession();
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    })().finally(() => {
      hydrationPromise = null;
    });
    return hydrationPromise;
  },

  setLoading: (isLoading) => set({ isLoading }),
}));
