import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { useWebSockets } from '../hooks/useWebSockets';
import { AppThemeProvider, useAppTheme, useThemedStyles } from '../ui/theme';
import { getQueuedExpenses, syncQueuedExpenses } from '../services/offlineExpenseQueue';
import { useAuthStore } from '../store/authStore';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { authenticateAppUnlock, isBiometricLockEnabled } from '../services/biometricLock';
import { createStyles } from '../ui/styles/appLayout.styles';

// Initialize TanStack Query Client for API state caching
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
      gcTime: 15 * 60 * 1000,
    },
  },
});

function AppWrapper({ children }: { children: React.ReactNode }) {
  const styles = useThemedStyles(createStyles);
  useWebSockets();
  const queryClient = useQueryClient();
  const router = useRouter();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const handledNotificationId = useRef<string | null>(null);
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [appLocked, setAppLocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const biometricEnabledRef = useRef(false);
  const unlockApp = useCallback(async () => {
    if (unlocking) return;
    setUnlocking(true);
    try {
      const result = await authenticateAppUnlock();
      if (result.success) setAppLocked(false);
    } finally { setUnlocking(false); }
  }, [unlocking]);

  useEffect(() => {
    if (!isAuthenticated) { biometricEnabledRef.current = false; setAppLocked(false); return; }
    void isBiometricLockEnabled().then((enabled) => {
      biometricEnabledRef.current = enabled;
      if (enabled) { setAppLocked(true); void unlockApp(); }
    });
  }, [isAuthenticated]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (!isAuthenticated) return;
      void isBiometricLockEnabled().then((enabled) => {
        biometricEnabledRef.current = enabled;
        if (!enabled) { setAppLocked(false); return; }
        if (state === 'background' || state === 'inactive') setAppLocked(true);
        if (state === 'active' && appLocked) void unlockApp();
      });
    });
    return () => subscription.remove();
  }, [isAuthenticated, appLocked, unlockApp]);
  const sync = useCallback(async () => {
    const queued = await getQueuedExpenses();
    setQueueCount(queued.length);
    if (!isAuthenticated || !queued.length || syncing) return;
    setSyncing(true);
    try {
      const result = await syncQueuedExpenses();
      setQueueCount(result.remaining.length);
      if (result.synced) {
        queryClient.invalidateQueries({ queryKey: ['groups'] });
        queryClient.invalidateQueries({ queryKey: ['group'] });
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
    } finally {
      setSyncing(false);
    }
  }, [isAuthenticated, queryClient, syncing]);

  useEffect(() => {
    void sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    const timer = setInterval(() => void sync(), 30000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [sync]);

  const handleNotificationResponse = useCallback((response: any) => {
    const identifier = response.notification.request.identifier;
    if (handledNotificationId.current === identifier) return;
    handledNotificationId.current = identifier;
    const data = response.notification.request.content.data as any;
    if (data?.type === 'chat' && data.friendId) {
      router.push({ pathname: '/(friend)/chat', params: { id: String(data.friendId), name: String(data.friendName || 'Friend') } });
    } else if (data?.type === 'expense' && data.expenseId) {
      router.push(`/(expense)/${String(data.expenseId)}`);
    } else if (data?.type === 'contract' && data.contractId) {
      router.push({ pathname: '/(contract)/[id]', params: { id: String(data.contractId) } });
    } else if (data?.type === 'friend_request') {
      router.push('/(tabs)/friends');
    } else if (data?.type === 'friend_request_accepted' && data.friendId) {
      router.push({ pathname: '/(friend)/[id]', params: { id: String(data.friendId), source: 'friend' } });
    } else if (data?.type === 'group_invitation') {
      router.push('/(tabs)/dashboard');
    } else if ((data?.type === 'payment_reminder' || data?.type === 'group_activity') && data.groupId) {
      router.push(`/(group)/${String(data.groupId)}`);
    } else if (data?.type === 'settlement') {
      router.push({ pathname: '/(settlement)/history', params: data.groupId ? { groupId: String(data.groupId) } : {} });
    } else {
      router.push('/(tabs)/activity');
    }
  }, [router]);

  useEffect(() => {
    if (!isAuthenticated || Constants.appOwnership === 'expo') return;
    let active = true;
    let notificationSubscription: { remove: () => void } | undefined;
    let appStateSubscription: { remove: () => void } | undefined;

    void Promise.all([import('expo-notifications'), import('../services/pushNotifications')]).then(([Notifications, push]) => {
      if (!active) return;
      const register = () => void push.registerPushNotifications().catch((error) => console.warn('Push registration failed:', error));
      register();
      appStateSubscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') register();
      });
      notificationSubscription = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);
      void Notifications.getLastNotificationResponseAsync().then((response) => {
        if (response) handleNotificationResponse(response);
      }).catch((error) => console.warn('Unable to read launch notification:', error));
    }).catch((error) => console.warn('Push notifications unavailable:', error));

    return () => {
      active = false;
      notificationSubscription?.remove();
      appStateSubscription?.remove();
    };
  }, [isAuthenticated, handleNotificationResponse]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {isAuthenticated && appLocked && (
        <View style={styles.lockOverlay}>
          <View style={styles.lockIcon}><Text style={styles.lockIconText}>◎</Text></View>
          <Text style={styles.lockTitle}>SplitGrid is locked</Text>
          <Text style={styles.lockText}>Authenticate to protect your groups, balances, and conversations.</Text>
          <TouchableOpacity style={styles.unlockButton} disabled={unlocking} onPress={() => void unlockApp()}>{unlocking ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.unlockText}>Unlock</Text>}</TouchableOpacity>
        </View>
      )}
      {queueCount > 0 && (
        <TouchableOpacity style={styles.syncBanner} onPress={() => router.push('/offline-queue')}>
          <Text style={styles.syncBannerText}>
            {syncing ? 'Syncing offline expenses…' : `${queueCount} offline expense${queueCount === 1 ? '' : 's'} waiting • Tap to review`}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function ThemedRootLayout() {
  const { theme, resolvedMode } = useAppTheme();
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
      <AppWrapper>
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: theme.card,
            },
            headerTintColor: theme.text,
            headerTitleStyle: {
              fontWeight: '800',
              fontSize: 17,
            },
            headerShadowVisible: false,
            contentStyle: {
              backgroundColor: theme.background,
            },
          }}
        >
          {/* Navigation configuration routes mapping */}
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/login" options={{ title: 'Log In', headerShown: false }} />
          <Stack.Screen name="(auth)/register" options={{ title: 'Register', headerShown: false }} />
          <Stack.Screen name="(auth)/verify-email" options={{ title: 'Verify Email', headerShown: false }} />
          <Stack.Screen name="(auth)/forgot-password" options={{ title: 'Forgot Password', headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="profile" options={{ title: 'My Profile', presentation: 'modal' }} />
          <Stack.Screen name="terms" options={{ title: 'Terms & Conditions' }} />
          <Stack.Screen name="privacy-policy" options={{ title: 'Privacy Policy' }} />
          <Stack.Screen name="(group)/[id]" options={{ title: 'Group Details' }} />
          <Stack.Screen name="(group)/create" options={{ title: 'Create Group', presentation: 'modal' }} />
          <Stack.Screen name="(group)/report" options={{ headerShown: false }} />
          <Stack.Screen name="(contract)/create" options={{ title: 'Create Contract', presentation: 'modal' }} />
          <Stack.Screen name="(contract)/[id]" options={{ title: 'Contract Details' }} />
          <Stack.Screen name="(contract)/transaction" options={{ title: 'Contract Transaction', presentation: 'modal' }} />
          <Stack.Screen name="(contract)/manage" options={{ title: 'Manage Contract' }} />
          <Stack.Screen name="(contract)/transactions" options={{ title: 'Contract Ledger' }} />
          <Stack.Screen name="(expense)/[id]" options={{ title: 'Expense Details' }} />
          <Stack.Screen name="(expense)/add" options={{ title: 'Add Expense', presentation: 'modal' }} />
          <Stack.Screen name="(settlement)/add" options={{ title: 'Record Settlement', presentation: 'modal' }} />
          <Stack.Screen name="(settlement)/history" options={{ title: 'Settlement History' }} />
          <Stack.Screen name="bill-splitter" options={{ title: 'Quick Split' }} />
          <Stack.Screen name="search" options={{ headerShown: false }} />
          <Stack.Screen name="security-center" options={{ headerShown: false }} />
          <Stack.Screen name="platform-admin" options={{ title: 'Platform Administration' }} />
          <Stack.Screen name="(friend)/chat" options={{ title: 'Chat' }} />
        </Stack>
      </AppWrapper>
    </QueryClientProvider>
  );
}

export default function RootLayout() {
  return <AppThemeProvider><ThemedRootLayout /></AppThemeProvider>;
}
