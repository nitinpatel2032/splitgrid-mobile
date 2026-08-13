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
import { resolveChatNotification, resolveNotificationDestination } from '../services/notificationNavigation';
import { api } from '../services/api';

const CHAT_REPLY_ACTION = 'reply';
const CHAT_MARK_READ_ACTION = 'mark-read';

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
  const currentUserId = useAuthStore((state) => state.user?.id);
  const handledNotificationResponses = useRef(new Set<string>());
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
    const responseKey = `${identifier}:${response.actionIdentifier || 'default'}`;
    if (handledNotificationResponses.current.has(responseKey)) return;
    handledNotificationResponses.current.add(responseKey);
    const notificationData = response.notification.request.content.data;
    const chat = resolveChatNotification(notificationData, currentUserId);
    const friendId = chat?.friendId || '';
    const dismissNotification = () => {
      void import('expo-notifications').then((Notifications) =>
        Promise.allSettled([
          Notifications.dismissNotificationAsync(identifier),
          Notifications.clearLastNotificationResponseAsync(),
        ])
      ).catch(() => undefined);
    };
    const markConversationRead = async () => {
      if (!friendId) return;
      const result = await api.put(`/friends/${friendId}/messages/read`);
      const unread = Number(result.data?.data?.totalUnreadCount || 0);
      const Notifications = await import('expo-notifications');
      await Notifications.setBadgeCountAsync(unread).catch(() => undefined);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    };
    if (response.actionIdentifier === CHAT_REPLY_ACTION) {
      const replyText = String(response.userText || '').trim();
      if (replyText && friendId) {
        void api.post(`/friends/${friendId}/messages`, {
          text: replyText,
          replyToId: notificationData?.messageId || undefined,
        }).then(async () => {
          await markConversationRead();
          queryClient.invalidateQueries({ queryKey: ['friend-messages', friendId] });
        }).catch((error) => console.warn('Unable to send notification reply:', error));
      }
      dismissNotification();
      return;
    }
    if (response.actionIdentifier === CHAT_MARK_READ_ACTION) {
      if (friendId) {
        void markConversationRead().catch((error) => console.warn('Unable to mark notification conversation as read:', error));
      }
      dismissNotification();
      return;
    }
    const destination = resolveNotificationDestination(notificationData, currentUserId);
    dismissNotification();
    if (destination.kind === 'chat') {
      router.navigate({ pathname: '/(friend)/chat', params: { id: destination.friendId, name: destination.friendName } });
    } else if (destination.kind === 'expense') {
      router.push('/(expense)/' + destination.expenseId);
    } else if (destination.kind === 'project') {
      router.push({ pathname: '/(project)/[id]', params: { id: destination.projectId } });
    } else if (destination.kind === 'friend') {
      router.push({ pathname: '/(friend)/[id]', params: { id: destination.friendId, source: 'friend' } });
    } else if (destination.kind === 'friends') {
      router.navigate({ pathname: '/(tabs)/friends', params: { source: 'notification' } });
    } else if (destination.kind === 'group') {
      router.push('/(group)/' + destination.groupId);
    } else if (destination.kind === 'groups') {
      router.push('/(tabs)/dashboard');
    } else if (destination.kind === 'settlements') {
      router.push({ pathname: '/(settlement)/history', params: destination.groupId ? { groupId: destination.groupId } : {} });
    } else {
      router.push('/(tabs)/activity');
    }
  }, [currentUserId, queryClient, router]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    let notificationSubscription: { remove: () => void } | undefined;
    let appStateSubscription: { remove: () => void } | undefined;

    void Promise.all([import('expo-notifications'), import('../services/pushNotifications')]).then(([Notifications, push]) => {
      if (!active) return;
      const register = () => {
        if (Constants.appOwnership === 'expo') return;
        void push.registerPushNotifications().catch((error) => console.warn('Push registration failed:', error));
      };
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
          <Stack.Screen name="(project)/create" options={{ title: 'Create Project', presentation: 'modal' }} />
          <Stack.Screen name="(project)/[id]" options={{ title: 'Project Details' }} />
          <Stack.Screen name="(project)/transaction" options={{ title: 'Project Transaction', presentation: 'modal' }} />
          <Stack.Screen name="(project)/manage" options={{ title: 'Manage Project' }} />
          <Stack.Screen name="(project)/transactions" options={{ title: 'Project Ledger' }} />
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
