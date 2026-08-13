import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { getLastMenuPath } from '../services/navigationMemory';

import { createStyles } from '../ui/styles/appIndex.styles';
import { useAppTheme, useThemedStyles } from '../ui/theme';

export default function IndexScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);
  const usageMode = useAuthStore((state) => state.user?.usageMode);
  const hydrate = useAuthStore((state) => state.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;
    if (!isAuthenticated) {
      router.replace('/(auth)/login');
      return;
    }
    void (async () => {
      try {
        const Notifications = await import('expo-notifications');
        // Notification navigation is handled by the root listener. Do not let
        // last-menu restoration replace its cold-start destination.
        if (await Notifications.getLastNotificationResponseAsync()) return;
      } catch {
        // Notification APIs may be unavailable in unsupported development clients.
      }
      const path = await getLastMenuPath(usageMode);
      if (!cancelled) router.replace(path);
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isLoading, router, usageMode]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={theme.accent} />
    </View>
  );
}
