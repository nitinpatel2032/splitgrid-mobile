import { formatDateTime } from '../../../utils/dateTime';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { useAuthStore } from '../../../store/authStore';

import { authenticateAppUnlock, getBiometricAvailability, isBiometricLockEnabled, setBiometricLockEnabled } from '../../../services/biometricLock';
import { createStyles } from './security-center.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { ScreenHeader } from '../../../ui/ScreenHeader';
import { ProfileDangerZone } from '../components/ProfileDangerZone';

const readableDevice = (value: string) => {
  if (/android|okhttp/i.test(value)) return 'Android device';
  if (/iphone|ios/i.test(value)) return 'iPhone or iPad';
  if (/windows/i.test(value)) return 'Windows device';
  if (/macintosh|mac os/i.test(value)) return 'Mac device';
  return value.length > 55 ? value.slice(0, 55) + '...' : value;
};

export default function SecurityCenterScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useAuthStore((state) => state.logout);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [accountManagementOpen, setAccountManagementOpen] = useState(false);
  useEffect(() => { void isBiometricLockEnabled().then(setBiometricEnabled); }, []);
  const toggleBiometric = async (enabled: boolean) => {
    setBiometricBusy(true);
    try {
      if (enabled) {
        const availability = await getBiometricAvailability();
        if (!availability.hasHardware || !availability.isEnrolled) {
          Alert.alert('Biometric lock unavailable', 'Set up fingerprint, face recognition, or a device screen lock first.');
          return;
        }
        const result = await authenticateAppUnlock();
        if (!result.success) return;
      }
      await setBiometricLockEnabled(enabled);
      setBiometricEnabled(enabled);
    } catch {
      Alert.alert('Could not update app lock', 'Please try again.');
    } finally { setBiometricBusy(false); }
  };
  const { data: sessions = [], isLoading, refetch } = useQuery({
    queryKey: ['active-sessions'],
    queryFn: async () => {
      const { data } = await api.get('/auth/sessions');
      return data.data;
    },
  });
  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.delete(`/auth/sessions/${id}`);
      return data.data;
    },
    onSuccess: (result) => {
      if (result?.revokedCurrentSession) {
        logout();
        queryClient.clear();
        router.replace('/(auth)/login');
      } else refetch();
    },
  });
  const revokeOthers = useMutation({
    mutationFn: async () => api.delete('/auth/sessions/others'),
    onSuccess: () => refetch(),
  });

  const deleteAccount = useMutation({
    mutationFn: async (currentPassword: string) =>
      api.delete('/users/me', { data: { currentPassword, confirmation: 'DELETE' } }),
    onSuccess: () => {
      logout();
      queryClient.clear();
      router.replace('/(auth)/login');
    },
  });
  const handleDeleteAccount = async (currentPassword: string) => {
    try {
      await deleteAccount.mutateAsync(currentPassword);
    } catch (error: any) {
      const details = error.response?.data?.details;
      const owned = details
        ? ' You still own ' + (details.ownedGroups || 0) + ' group(s) and ' + (details.ownedContracts || 0) + ' contract(s).'
        : '';
      Alert.alert('Account not deleted', (error.response?.data?.error || 'Failed to delete account') + owned);
      throw error;
    }
  };
  return (
    <View style={styles.container}>
      <ScreenHeader title="Security Center" subtitle="Active devices and account access" />
      <View style={styles.notice}>
        <Text style={styles.noticeTitle}>Your sessions are protected</Text>
        <Text style={styles.noticeText}>Refresh tokens are encrypted on your device and stored as one-way hashes on the server. Revoke anything you do not recognize.</Text>
      </View>
      {isLoading ? <View style={styles.center}><ActivityIndicator color={theme.accent} size="large" /></View> : (
        <FlatList
          data={sessions}
          keyExtractor={(item: any) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View>
              <View style={styles.biometricCard}>
                <View style={styles.biometricIcon}><Text style={styles.biometricIconText}>{'\u25CE'}</Text></View>
                <View style={{ flex: 1 }}><Text style={styles.biometricTitle}>Biometric app lock</Text><Text style={styles.biometricText}>Require fingerprint, face recognition, or device authentication when reopening SplitGrid.</Text></View>
                <Switch value={biometricEnabled} disabled={biometricBusy} onValueChange={(value) => void toggleBiometric(value)} trackColor={{ false: theme.border, true: theme.primary }} thumbColor="#FFFFFF" />
              </View>
            {sessions.length > 1 ? (
              <TouchableOpacity
                style={styles.revokeOthers}
                onPress={() => Alert.alert('Sign out other devices?', 'Your current device will remain signed in.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign out others', style: 'destructive', onPress: () => revokeOthers.mutate() },
                ])}
              >
                <Text style={styles.revokeOthersText}>Sign out all other devices</Text>
              </TouchableOpacity>
            ) : null}
            </View>
          }
          ListFooterComponent={
            <View style={styles.accountManagement}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ expanded: accountManagementOpen }}
                style={styles.accountManagementHeader}
                onPress={() => setAccountManagementOpen((open) => !open)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.accountManagementTitle}>Account management</Text>
                  <Text style={styles.accountManagementText}>Sensitive account controls</Text>
                </View>
                <Text style={styles.accountManagementArrow}>{accountManagementOpen ? '\u2212' : '+'}</Text>
              </TouchableOpacity>
              {accountManagementOpen ? (
                <ProfileDangerZone onDelete={handleDeleteAccount} isDeleting={deleteAccount.isPending} />
              ) : null}
            </View>
          }
          renderItem={({ item }: any) => (
            <View style={[styles.session, item.isCurrent && styles.currentSession]}>
              <View style={styles.deviceIcon}><Text style={styles.deviceIconText}>{'\u25C6'}</Text></View>
              <View style={{ flex: 1 }}>
                <View style={styles.deviceTitleRow}>
                  <Text style={styles.deviceTitle}>{readableDevice(item.deviceInfo)}</Text>
                  {item.isCurrent && <View style={styles.currentBadge}><Text style={styles.currentText}>THIS DEVICE</Text></View>}
                </View>
                <Text style={styles.meta}>Signed in {formatDateTime(item.createdAt)}</Text>
                {item.ipAddress && <Text style={styles.meta}>IP {item.ipAddress}</Text>}
              </View>
              <TouchableOpacity
                style={styles.revokeButton}
                disabled={revoke.isPending}
                onPress={() => Alert.alert(item.isCurrent ? 'Sign out this device?' : 'Revoke this device?', 'Access will be removed immediately.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Revoke', style: 'destructive', onPress: () => revoke.mutate(item.id) },
                ])}
              >
                <Text style={styles.revokeText}>{item.isCurrent ? 'Sign out' : 'Revoke'}</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}
