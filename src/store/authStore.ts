import { create } from 'zustand';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  defaultCurrency: string;
  avatarUrl?: string;
  upiId?: string;
  notificationPreferences?: {
    expenseCreated: boolean;
    settlementLogged: boolean;
    groupInvites: boolean;
  };
  defaultSplitMethod?: 'equal' | 'exact' | 'percentage' | 'shares' | 'adjustment';
}

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (user: UserProfile, accessToken: string, refreshToken: string) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: false,
  login: (user, accessToken, refreshToken) =>
    set({
      user,
      accessToken,
      refreshToken,
      isAuthenticated: true,
      isLoading: false,
    }),
  logout: () =>
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
    }),
  setLoading: (isLoading) => set({ isLoading }),
}));
