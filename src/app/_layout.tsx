import React from 'react';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useWebSockets } from '../hooks/useWebSockets';
import { THEME } from '../ui/theme';

// Initialize TanStack Query Client for API state caching
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppWrapper({ children }: { children: React.ReactNode }) {
  useWebSockets();
  return <>{children}</>;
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
          <Stack.Screen name="(auth)/reset-password" options={{ title: 'Reset Password', headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="profile" options={{ title: 'My Profile', presentation: 'modal' }} />
          <Stack.Screen name="(group)/[id]" options={{ title: 'Group Details' }} />
          <Stack.Screen name="(group)/create" options={{ title: 'Create Group', presentation: 'modal' }} />
          <Stack.Screen name="(expense)/[id]" options={{ title: 'Expense Details' }} />
          <Stack.Screen name="(expense)/add" options={{ title: 'Add Expense', presentation: 'modal' }} />
          <Stack.Screen name="(settlement)/add" options={{ title: 'Record Settlement', presentation: 'modal' }} />
          <Stack.Screen name="(settlement)/history" options={{ title: 'Settlement History' }} />
          <Stack.Screen name="bill-splitter" options={{ title: 'Quick Split' }} />
          <Stack.Screen name="(friend)/chat" options={{ title: 'Chat' }} />
        </Stack>
      </AppWrapper>
    </QueryClientProvider>
  );
}
