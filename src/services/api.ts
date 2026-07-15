import axios, { AxiosInstance } from 'axios';
import { useAuthStore } from '../store/authStore';
import { router } from 'expo-router';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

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
        // Attempt to request a new token pair using refresh token
        const res = await axios.post(`${API_BASE_URL}/auth/refresh-token`, {
          refreshToken: currentRefreshToken,
        });

        const { accessToken, refreshToken, user } = res.data;

        // Save new state
        useAuthStore.getState().login(user, accessToken, refreshToken);

        // Retry the original request with new token
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (err) {
        useAuthStore.getState().logout();
        router.replace('/(auth)/login');
        return Promise.reject(error);
      }
    }

    // Direct 401 handler (e.g. no token sent because store was wiped during Metro reload)
    if (error.response && error.response.status === 401) {
      useAuthStore.getState().logout();
      router.replace('/(auth)/login');
    }

    return Promise.reject(error);
  }
);
