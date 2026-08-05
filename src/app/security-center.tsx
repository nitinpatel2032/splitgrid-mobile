import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { THEME } from '../ui/theme';
import { authenticateAppUnlock, getBiometricAvailability, isBiometricLockEnabled, setBiometricLockEnabled } from '../services/biometricLock';

const readableDevice = (value: string) => {
  if (/android|okhttp/i.test(value)) return 'Android device';
  if (/iphone|ios/i.test(value)) return 'iPhone or iPad';
  if (/windows/i.test(value)) return 'Windows device';
  if (/macintosh|mac os/i.test(value)) return 'Mac device';
  return value.length > 55 ? `${value.slice(0, 55)}…` : value;
};

export default function SecurityCenterScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useAuthStore((state) => state.logout);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Text style={styles.back}>‹</Text></TouchableOpacity>
        <View><Text style={styles.title}>Security Center</Text><Text style={styles.subtitle}>Active devices and account access</Text></View>
      </View>
      <View style={styles.notice}>
        <Text style={styles.noticeTitle}>Your sessions are protected</Text>
        <Text style={styles.noticeText}>Refresh tokens are encrypted on your device and stored as one-way hashes on the server. Revoke anything you do not recognize.</Text>
      </View>
      {isLoading ? <View style={styles.center}><ActivityIndicator color={THEME.accent} size="large" /></View> : (
        <FlatList
          data={sessions}
          keyExtractor={(item: any) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View>
              <View style={styles.biometricCard}>
                <View style={styles.biometricIcon}><Text style={styles.biometricIconText}>◎</Text></View>
                <View style={{ flex: 1 }}><Text style={styles.biometricTitle}>Biometric app lock</Text><Text style={styles.biometricText}>Require fingerprint, face recognition, or device authentication when reopening SplitGrid.</Text></View>
                <Switch value={biometricEnabled} disabled={biometricBusy} onValueChange={(value) => void toggleBiometric(value)} trackColor={{ false: THEME.border, true: THEME.primary }} thumbColor="#FFFFFF" />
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
          renderItem={({ item }: any) => (
            <View style={[styles.session, item.isCurrent && styles.currentSession]}>
              <View style={styles.deviceIcon}><Text style={styles.deviceIconText}>◆</Text></View>
              <View style={{ flex: 1 }}>
                <View style={styles.deviceTitleRow}>
                  <Text style={styles.deviceTitle}>{readableDevice(item.deviceInfo)}</Text>
                  {item.isCurrent && <View style={styles.currentBadge}><Text style={styles.currentText}>THIS DEVICE</Text></View>}
                </View>
                <Text style={styles.meta}>Signed in {new Date(item.createdAt).toLocaleString('en-IN')}</Text>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 48, paddingHorizontal: 16, paddingBottom: 13, backgroundColor: THEME.card },
  back: { color: THEME.text, fontSize: 36, lineHeight: 36 },
  title: { color: THEME.text, fontSize: 20, fontWeight: '900' },
  subtitle: { color: THEME.textMuted, fontSize: 11 },
  notice: { margin: 14, padding: 14, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(20,184,166,0.4)', backgroundColor: 'rgba(20,184,166,0.08)' },
  noticeTitle: { color: THEME.accent, fontSize: 13, fontWeight: '900' },
  noticeText: { color: THEME.textMuted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 14, paddingBottom: 30 },
  biometricCard: { flexDirection: 'row', alignItems: 'center', padding: 13, marginBottom: 12, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(99,102,241,.45)', backgroundColor: THEME.card },
  biometricIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: 'rgba(99,102,241,.15)' },
  biometricIconText: { color: THEME.primary, fontSize: 22, fontWeight: '900' },
  biometricTitle: { color: THEME.text, fontSize: 12, fontWeight: '900' },
  biometricText: { color: THEME.textMuted, fontSize: 9, lineHeight: 13, marginTop: 3, paddingRight: 8 },
  revokeOthers: { alignItems: 'center', padding: 11, marginBottom: 10, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)' },
  revokeOthersText: { color: THEME.danger, fontSize: 12, fontWeight: '800' },
  session: { flexDirection: 'row', alignItems: 'center', padding: 13, marginBottom: 9, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  currentSession: { borderColor: 'rgba(34,197,94,0.45)' },
  deviceIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: 'rgba(99,102,241,0.12)' },
  deviceIconText: { color: THEME.primary, fontSize: 12 },
  deviceTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  deviceTitle: { flexShrink: 1, color: THEME.text, fontSize: 12, fontWeight: '800' },
  currentBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4, backgroundColor: 'rgba(34,197,94,0.15)' },
  currentText: { color: THEME.success, fontSize: 7, fontWeight: '900' },
  meta: { color: THEME.textMuted, fontSize: 9, marginTop: 3 },
  revokeButton: { marginLeft: 7, paddingHorizontal: 8, paddingVertical: 6 },
  revokeText: { color: THEME.danger, fontSize: 10, fontWeight: '800' },
});
