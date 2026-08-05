import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useWebSockets } from '../hooks/useWebSockets';
import { THEME } from '../ui/theme';
import { getQueuedExpenses, syncQueuedExpenses } from '../services/offlineExpenseQueue';
import { useAuthStore } from '../store/authStore';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { registerPushNotifications } from '../services/pushNotifications';
import { authenticateAppUnlock, isBiometricLockEnabled } from '../services/biometricLock';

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

  const handleNotificationResponse = useCallback((response: Notifications.NotificationResponse) => {
    const identifier = response.notification.request.identifier;
    if (handledNotificationId.current === identifier) return;
    handledNotificationId.current = identifier;
    const data = response.notification.request.content.data as any;
    if (data?.type === 'chat' && data.friendId) {
      router.push({ pathname: '/(friend)/chat', params: { id: String(data.friendId), name: String(data.friendName || 'Friend') } });
    } else if (data?.type === 'expense' && data.expenseId) {
      router.push(`/(expense)/${String(data.expenseId)}`);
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
    if (!isAuthenticated) return;
    const register = () => void registerPushNotifications().catch((error) => console.warn('Push registration failed:', error));
    register();
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') register();
    });
    const subscription = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) handleNotificationResponse(response);
    }).catch((error) => console.warn('Unable to read launch notification:', error));
    return () => {
      subscription.remove();
      appStateSubscription.remove();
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

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <AppWrapper>
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: THEME.card,
            },
            headerTintColor: THEME.text,
            headerTitleStyle: {
              fontWeight: '800',
            },
            headerShadowVisible: false,
            contentStyle: {
              backgroundColor: THEME.background,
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
          <Stack.Screen name="(group)/[id]" options={{ title: 'Group Details' }} />
          <Stack.Screen name="(group)/create" options={{ title: 'Create Group', presentation: 'modal' }} />
          <Stack.Screen name="(group)/report" options={{ headerShown: false }} />
          <Stack.Screen name="(expense)/[id]" options={{ title: 'Expense Details' }} />
          <Stack.Screen name="(expense)/add" options={{ title: 'Add Expense', presentation: 'modal' }} />
          <Stack.Screen name="(settlement)/add" options={{ title: 'Record Settlement', presentation: 'modal' }} />
          <Stack.Screen name="(settlement)/history" options={{ title: 'Settlement History' }} />
          <Stack.Screen name="bill-splitter" options={{ title: 'Quick Split' }} />
          <Stack.Screen name="search" options={{ headerShown: false }} />
          <Stack.Screen name="security-center" options={{ headerShown: false }} />
          <Stack.Screen name="(friend)/chat" options={{ title: 'Chat' }} />
        </Stack>
      </AppWrapper>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  lockOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 1000, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: THEME.background },
  lockIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 18, borderWidth: 1, borderColor: THEME.primary, backgroundColor: 'rgba(99,102,241,.16)' },
  lockIconText: { color: THEME.primary, fontSize: 38, fontWeight: '900' },
  lockTitle: { color: THEME.text, fontSize: 22, fontWeight: '900' },
  lockText: { maxWidth: 310, color: THEME.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 },
  unlockButton: { minWidth: 150, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 22, borderRadius: 12, backgroundColor: THEME.primary },
  unlockText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  syncBanner: { position: 'absolute', left: 12, right: 12, bottom: 14, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 9, backgroundColor: '#312E81', borderWidth: 1, borderColor: THEME.primary },
  syncBannerText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', textAlign: 'center' },
});
