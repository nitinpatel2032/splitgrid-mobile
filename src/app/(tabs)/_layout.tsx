import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../services/api';
import { UI, useAppTheme } from '../../ui/theme';
import { saveLastMenu } from '../../services/navigationMemory';
import { useAuthStore } from '../../store/authStore';

function NotificationBadge({ count }: { count: number }) {
  const { theme } = useAppTheme();
  if (count === 0) return null;

  return (
    <View
      style={{
        position: 'absolute',
        top: -5,
        right: -9,
        minWidth: 17,
        height: 17,
        paddingHorizontal: 4,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.danger,
        borderWidth: 1.5,
        borderColor: theme.card,
      }}
    >
      <Ionicons name="ellipse" size={count > 0 ? 5 : 0} color={theme.white} />
    </View>
  );
}

export default function TabLayout() {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const usageMode = useAuthStore((state) => state.user?.usageMode || 'everything');
  const { data: unreadData } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const { data } = await api.get('/notifications/unread-count');
      return data.data;
    },
    refetchInterval: 30_000,
  });
  const unreadCount = unreadData?.count || 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: UI.tabBarHeight + insets.bottom,
          paddingTop: 7,
          paddingBottom: Math.max(insets.bottom, 8),
          backgroundColor: theme.card,
          borderTopWidth: 1,
          borderTopColor: theme.border,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
          elevation: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.1 },
        tabBarItemStyle: { paddingVertical: 2 },
      }}
    >
      {usageMode === 'personal_spending' ? <Tabs.Screen name="analytics" listeners={{ tabPress: () => void saveLastMenu('analytics') }} options={{ title: 'Home', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'bar-chart' : 'bar-chart-outline'} color={color} size={21} /> }} /> : null}
      {usageMode === 'contractor' ? <Tabs.Screen name="contracts" listeners={{ tabPress: () => void saveLastMenu('contracts') }} options={{ title: 'Home', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'briefcase' : 'briefcase-outline'} color={color} size={21} /> }} /> : null}
      {usageMode !== 'personal_spending' && usageMode !== 'contractor' ? <Tabs.Screen name="dashboard" listeners={{ tabPress: () => void saveLastMenu('dashboard') }} options={{ title: usageMode === 'group_expenses' ? 'Home' : 'Groups', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'people' : 'people-outline'} color={color} size={21} /> }} /> : null}
      {usageMode === 'personal_spending' || usageMode === 'contractor' ? <Tabs.Screen name="dashboard" listeners={{ tabPress: () => void saveLastMenu('dashboard') }} options={{ title: 'Groups', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'people' : 'people-outline'} color={color} size={21} /> }} /> : null}
      <Tabs.Screen name="friends" listeners={{ tabPress: () => void saveLastMenu('friends') }} options={{ title: 'Friends', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'person' : 'person-outline'} color={color} size={21} /> }} />
      {usageMode !== 'personal_spending' ? <Tabs.Screen name="analytics" listeners={{ tabPress: () => void saveLastMenu('analytics') }} options={{ title: 'Spending', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'bar-chart' : 'bar-chart-outline'} color={color} size={21} /> }} /> : null}
      {usageMode !== 'contractor' ? <Tabs.Screen name="contracts" listeners={{ tabPress: () => void saveLastMenu('contracts') }} options={{ title: 'Contracts', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'briefcase' : 'briefcase-outline'} color={color} size={21} /> }} /> : null}      <Tabs.Screen
        name="activity"
        listeners={{ tabPress: () => void saveLastMenu('activity') }}
        options={{
          title: 'Activity',
          tabBarIcon: ({ color, focused }) => (
            <View>
              <Ionicons name={focused ? 'notifications' : 'notifications-outline'} color={color} size={21} />
              <NotificationBadge count={unreadCount} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
