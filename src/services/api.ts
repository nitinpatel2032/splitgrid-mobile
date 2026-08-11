import axios, { AxiosInstance } from 'axios';
import { useAuthStore } from '../store/authStore';
import { router } from 'expo-router';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
if (!__DEV__ && !API_BASE_URL.startsWith('https://')) {
  throw new Error('EXPO_PUBLIC_API_URL must use HTTPS in production');
}
let refreshPromise: Promise<string> | null = null;

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authenticatedImageSource = (uri: string) => {
  const accessToken = useAuthStore.getState().accessToken;
  return {
    uri,
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  };
};

// Request Interceptor: Attach the current Access Token if available
api.interceptors.request.use(
  (config) => {
    const accessToken = useAuthStore.getState().accessToken;
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Handle Token Expiration and Refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Check if error is due to token expiration
    if (
      error.response &&
      error.response.status === 401 &&
      error.response.data?.code === 'TOKEN_EXPIRED' &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
      const currentRefreshToken = useAuthStore.getState().refreshToken;

      if (!currentRefreshToken) {
        useAuthStore.getState().logout();
        router.replace('/(auth)/login');
        return Promise.reject(error);
      }

      try {
        if (!refreshPromise) {
          refreshPromise = axios.post(`${API_BASE_URL}/auth/refresh-token`, {
            refreshToken: currentRefreshToken,
          }).then((res) => {
            const { accessToken, refreshToken, user } = res.data.data;
            useAuthStore.getState().login(user, accessToken, refreshToken);
            return accessToken;
          }).finally(() => {
            refreshPromise = null;
          });
        }
        const accessToken = await refreshPromise;

        // Retry the original request with new token
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (err) {
        if (!(err as any)?.response) {
          return Promise.reject(err);
        }
        useAuthStore.getState().logout();
        router.replace('/(auth)/login');
        return Promise.reject(error);
      }
    }

    if (error.response?.status === 403 && error.response?.data?.code === 'ACCOUNT_SUSPENDED') {
      useAuthStore.getState().logout();
      router.replace('/(auth)/login');
      return Promise.reject(error);
    }

    // Direct 401 handler (e.g. no token sent because store was wiped during Metro reload)
    if (error.response && error.response.status === 401) {
      useAuthStore.getState().logout();
      router.replace('/(auth)/login');
    }

    return Promise.reject(error);
  }
);
