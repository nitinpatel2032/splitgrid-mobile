import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { useAuthStore } from '../../../store/authStore';
import { useAppTheme } from '../../../ui/theme';
import { formatDateTime } from '../../../utils/dateTime';
import { UserDataControl } from '../components/UserDataControl';

type Overview = { users: number; activeUsers30d: number; suspendedUsers: number; groups: number; failedDeliveries: number };
type AdminUser = { _id: string; name: string; email: string; username?: string; platformRole?: 'owner' | 'support' | 'analyst'; isVerified: boolean; isSuspended: boolean; suspensionReason?: string; usageMode?: string; createdAt: string };
type UserDetails = AdminUser & { suspendedUntil?: string; groups: number; projects: number; activeSessions: number; lastActiveAt: string; termsVersion?: string };
type AdminHealth = { database: string; failedDeliveries: number; stuckDeliveries: number; activeSessions: number; needsAttention: number };
const adminError = (error: any) => error?.response?.data?.error || error?.message || 'Unable to reach the administration service.';

export default function PlatformAdminScreen() {
  const { theme } = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useRouter();
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.user?.platformRole);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [detailId, setDetailId] = useState('');
  const [reason, setReason] = useState('');
  const [durationDays, setDurationDays] = useState<number | null>(7);
  const [auditSearch, setAuditSearch] = useState('');

  const overview = useQuery<Overview>({ queryKey: ['admin-overview'], queryFn: async () => (await api.get('/admin/overview', { timeout: 12000 })).data.data, enabled: Boolean(role), retry: 1 });
  const users = useQuery<{ items: AdminUser[]; total: number }>({ queryKey: ['admin-users', search], queryFn: async () => (await api.get('/admin/users', { params: { search: search.trim() || undefined, limit: 50 }, timeout: 12000 })).data.data, enabled: Boolean(role), retry: 1 });
  const health = useQuery<AdminHealth>({ queryKey: ['admin-health'], queryFn: async () => (await api.get('/admin/health', { timeout: 12000 })).data.data, enabled: Boolean(role), retry: 1 });
  const details = useQuery<UserDetails>({ queryKey: ['admin-user', detailId], queryFn: async () => (await api.get(`/admin/users/${detailId}`)).data.data, enabled: Boolean(role && detailId) });
  const audits = useQuery<any[]>({ queryKey: ['admin-audits', auditSearch], queryFn: async () => (await api.get('/admin/audits', { params: { action: auditSearch.trim() || undefined } })).data.data, enabled: Boolean(role) });
  const refreshAdmin = () => { queryClient.invalidateQueries({ queryKey: ['admin-users'] }); queryClient.invalidateQueries({ queryKey: ['admin-user'] }); queryClient.invalidateQueries({ queryKey: ['admin-overview'] }); };
  const suspend = useMutation({ mutationFn: async ({ user, suspended }: { user: AdminUser; suspended: boolean }) => (await api.patch(`/admin/users/${user._id}/suspension`, { suspended, reason: suspended ? reason.trim() : undefined, durationDays: suspended ? durationDays : undefined })).data.data, onSuccess: () => { setSelected(null); setReason(''); refreshAdmin(); }, onError: (error: any) => Alert.alert('Action failed', adminError(error)) });
  const forceLogout = useMutation({ mutationFn: async (userId: string) => (await api.post(`/admin/users/${userId}/force-logout`)).data.data, onSuccess: (data) => { Alert.alert('Sessions revoked', `${data.revokedSessions} active session${data.revokedSessions === 1 ? '' : 's'} revoked.`); queryClient.invalidateQueries({ queryKey: ['admin-user'] }); }, onError: (error: any) => Alert.alert('Action failed', adminError(error)) });
  const setRole = useMutation({ mutationFn: async ({ userId, nextRole }: { userId: string; nextRole: 'support' | 'analyst' | null }) => api.patch(`/admin/users/${userId}/role`, { role: nextRole }), onSuccess: refreshAdmin, onError: (error: any) => Alert.alert('Role update failed', adminError(error)) });
  const handleUserDeleted = () => { setDetailId(''); queryClient.removeQueries({ queryKey: ['admin-user'] }); refreshAdmin(); queryClient.invalidateQueries({ queryKey: ['admin-audits'] }); Alert.alert('User deleted', 'Account access, private data and owned records were permanently removed.'); };

  if (!role) return <View style={styles.center}><Text style={styles.title}>Administrator access required</Text><TouchableOpacity onPress={() => router.back()}><Text style={styles.link}>Go back</Text></TouchableOpacity></View>;

  const metrics = overview.data ? [['Users', overview.data.users], ['Active 30d', overview.data.activeUsers30d], ['Suspended', overview.data.suspendedUsers], ['Groups', overview.data.groups], ['Delivery failures', overview.data.failedDeliveries]] : [];
  const closeUserActions = () => { setSelected(null); setDetailId(''); setReason(''); };
  const openDetails = (userId: string) => { setSelected(null); setReason(''); setDetailId(detailId === userId ? '' : userId); };
  const openSuspension = (user: AdminUser) => { setDetailId(''); setReason(''); setSelected(selected?._id === user._id ? null : user); };

  const header = <>
    <Text style={styles.eyebrow}>{role.toUpperCase()} ACCESS</Text><Text style={styles.title}>Platform administration</Text><Text style={styles.subtitle}>Manage accounts, access, data and operational issues.</Text>
    {overview.isLoading ? <Loading text="Loading administration data..." styles={styles} color={theme.primary} /> : overview.isError ? <ErrorCard text={adminError(overview.error)} onRetry={() => void overview.refetch()} styles={styles} /> : <View style={styles.grid}>{metrics.map(([label, value]) => <View key={String(label)} style={styles.metric}><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>)}</View>}
    {health.data ? <View style={styles.card}><Text style={styles.cardTitle}>Operational health</Text><Text style={styles.rowText}>Database: {health.data.database}</Text><Text style={styles.rowText}>Active sessions: {health.data.activeSessions}</Text><Text style={[styles.rowText, health.data.needsAttention > 0 && styles.reason]}>Needs attention: {health.data.needsAttention} delivery issue{health.data.needsAttention === 1 ? '' : 's'}</Text></View> : null}
    <Text style={styles.sectionTitle}>Users {users.data ? `(${users.data.total})` : ''}</Text>
    {users.isLoading ? <Loading text="Loading users..." styles={styles} color={theme.primary} /> : users.isError ? <ErrorCard text={adminError(users.error)} onRetry={() => void users.refetch()} styles={styles} /> : null}
    <TextInput style={styles.input} value={search} onChangeText={setSearch} placeholder="Search name, email or username" placeholderTextColor={theme.textMuted} autoCapitalize="none" />
  </>;

  const renderExpanded = (item: AdminUser) => {
    if (selected?._id === item._id) return <View style={styles.expandedPanel}>
      <View style={styles.expandedHeader}><Text style={styles.expandedTitle}>{item.isSuspended ? 'Restore account' : 'Suspend account'}</Text><Action label="Close" tone="secondary" onPress={closeUserActions} styles={styles} /></View>
      {!item.isSuspended ? <><TextInput style={[styles.input, styles.reasonInput]} value={reason} onChangeText={setReason} placeholder="Reason (required)" placeholderTextColor={theme.textMuted} maxLength={300} multiline /><Text style={styles.meta}>Suspension duration</Text><View style={styles.actions}>{([1, 7, 30, null] as const).map((days) => <Action key={String(days)} label={days ? `${days} day${days === 1 ? '' : 's'}` : 'Permanent'} active={durationDays === days} onPress={() => setDurationDays(days)} styles={styles} />)}</View></> : <Text style={styles.rowText}>Restore this user's access to the platform.</Text>}
      <View style={styles.expandedActions}><Action label="Cancel" tone="secondary" onPress={closeUserActions} styles={styles} /><Action label={item.isSuspended ? 'Restore access' : 'Suspend user'} active disabled={suspend.isPending || (!item.isSuspended && reason.trim().length < 3)} onPress={() => suspend.mutate({ user: item, suspended: !item.isSuspended })} styles={styles} /></View>
    </View>;
    if (detailId === item._id) return <View style={styles.expandedPanel}>
      <View style={styles.expandedHeader}><Text style={styles.expandedTitle}>User details</Text><Action label="Close" tone="secondary" onPress={closeUserActions} styles={styles} /></View>
      {details.isLoading ? <ActivityIndicator color={theme.primary} /> : details.data ? <><Text style={styles.userName}>{details.data.name}</Text><Text style={styles.rowText}>{details.data.email}</Text><Text style={styles.meta}>Last active {formatDateTime(details.data.lastActiveAt)}</Text><Text style={styles.rowText}>Groups: {details.data.groups} · Projects: {details.data.projects}</Text><Text style={styles.rowText}>Active devices: {details.data.activeSessions}</Text><Text style={styles.rowText}>Terms: {details.data.termsVersion || 'Not recorded'}</Text><View style={styles.expandedActions}>{role !== 'analyst' ? <Action label="Force logout all devices" tone="warning" disabled={forceLogout.isPending} onPress={() => Alert.alert('Log out all devices?', 'The user must sign in again on every device.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: () => forceLogout.mutate(details.data!._id) }])} styles={styles} /> : null}</View>{role === 'owner' && details.data.platformRole !== 'owner' ? <UserDataControl user={details.data} onDeleted={handleUserDeleted} /> : null}</> : <Text style={styles.rowText}>Unable to load user details.</Text>}
    </View>;
    return null;
  };

  const footer = <View style={styles.card}><Text style={styles.cardTitle}>Audit history</Text><TextInput style={styles.input} value={auditSearch} onChangeText={setAuditSearch} placeholder="Filter by action" placeholderTextColor={theme.textMuted} />{(audits.data || []).slice(0, 20).map((item) => <Text key={item._id} style={styles.meta}>{formatDateTime(item.createdAt)} · {item.action} · {item.actorId?.email || 'admin'}</Text>)}</View>;

  return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><FlatList contentContainerStyle={styles.content} data={users.data?.items || []} keyExtractor={(item) => item._id} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={overview.isRefetching || users.isRefetching} onRefresh={() => { void overview.refetch(); void users.refetch(); }} tintColor={theme.primary} />} ListHeaderComponent={header} ListFooterComponent={footer} renderItem={({ item }) => <View style={styles.card}><View style={styles.userHeader}><View style={{ flex: 1 }}><Text style={styles.userName}>{item.name}</Text><Text style={styles.rowText}>{item.email}</Text></View><Text style={[styles.badge, item.isSuspended && styles.danger]}>{item.isSuspended ? 'SUSPENDED' : item.platformRole?.toUpperCase() || 'USER'}</Text></View><Text style={styles.meta}>Created {formatDateTime(item.createdAt)} · {item.usageMode?.replace('_', ' ') || 'everything'}</Text>{item.suspensionReason ? <Text style={styles.reason}>{item.suspensionReason}</Text> : null}<View style={styles.actions}><Action label={detailId === item._id ? 'Hide details' : 'View details'} onPress={() => openDetails(item._id)} styles={styles} />{role !== 'analyst' ? <Action label={selected?._id === item._id ? 'Cancel action' : item.isSuspended ? 'Restore' : 'Suspend'} onPress={() => openSuspension(item)} styles={styles} /> : null}{role === 'owner' && item.platformRole !== 'owner' ? <>{(['support', 'analyst'] as const).map((nextRole) => <Action key={nextRole} label={nextRole} onPress={() => setRole.mutate({ userId: item._id, nextRole })} styles={styles} />)}{item.platformRole ? <Action label="Remove role" onPress={() => setRole.mutate({ userId: item._id, nextRole: null })} styles={styles} /> : null}</> : null}</View>{renderExpanded(item)}</View>} /></KeyboardAvoidingView>;
}

function Action({ label, onPress, styles, active, disabled, tone }: any) { return <TouchableOpacity disabled={disabled} style={[styles.action, tone === 'secondary' && styles.secondaryAction, tone === 'warning' && styles.warningAction, active && styles.primary, disabled && { opacity: .4 }]} onPress={onPress}><Text style={[active ? styles.primaryText : styles.actionText, tone === 'warning' && styles.warningActionText]}>{label}</Text></TouchableOpacity>; }
function Loading({ text, styles, color }: any) { return <View style={styles.loadingRow}><ActivityIndicator color={color} /><Text style={styles.rowText}>{text}</Text></View>; }
function ErrorCard({ text, onRetry, styles }: any) { return <View style={styles.errorCard}><Text style={styles.errorTitle}>Could not load data</Text><Text style={styles.rowText}>{text}</Text><Action label="Retry" onPress={onRetry} styles={styles} /></View>; }

const createStyles = (t: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.background }, content: { padding: 16, paddingBottom: 40 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.background, padding: 24 },
  eyebrow: { color: t.primary, fontSize: 11, fontWeight: '900' }, title: { color: t.text, fontSize: 26, fontWeight: '900', marginTop: 5 }, subtitle: { color: t.textMuted, fontSize: 13, lineHeight: 19, marginVertical: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 }, metric: { width: '48%', backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: 12, padding: 13 }, metricValue: { color: t.text, fontSize: 22, fontWeight: '900' }, metricLabel: { color: t.textMuted, fontSize: 11, marginTop: 3 },
  card: { backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: 13, padding: 13, marginBottom: 10 }, sectionTitle: { color: t.text, fontSize: 17, fontWeight: '900', marginTop: 14, marginBottom: 9 }, cardTitle: { color: t.text, fontSize: 17, fontWeight: '900', marginBottom: 9 },
  input: { borderColor: t.border, borderWidth: 1, borderRadius: 10, padding: 11, color: t.text, backgroundColor: t.background, marginBottom: 12 }, reasonInput: { minHeight: 74, marginTop: 12, textAlignVertical: 'top' }, rowText: { color: t.textMuted, fontSize: 12, lineHeight: 18 },
  userHeader: { flexDirection: 'row', alignItems: 'center' }, userName: { color: t.text, fontSize: 15, fontWeight: '800' }, badge: { color: t.primary, fontSize: 9, fontWeight: '900' }, danger: { color: t.danger }, meta: { color: t.textMuted, fontSize: 10, lineHeight: 16, marginTop: 5 }, reason: { color: t.warning, fontSize: 11, marginTop: 5 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 }, action: { minHeight: 38, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: t.border, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 }, actionText: { color: t.text, fontSize: 11, fontWeight: '800' }, primary: { backgroundColor: t.primary, borderColor: t.primary }, primaryText: { color: '#fff', fontSize: 11, fontWeight: '900' }, secondaryAction: { backgroundColor: t.background }, warningAction: { borderColor: t.warning, backgroundColor: t.background }, warningActionText: { color: t.warning },
  expandedPanel: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: t.border }, expandedHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }, expandedTitle: { flex: 1, color: t.text, fontSize: 15, fontWeight: '900' }, expandedActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  link: { color: t.primary, fontWeight: '800', marginTop: 12 }, loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 14 }, errorCard: { backgroundColor: t.card, borderWidth: 1, borderColor: t.danger, borderRadius: 12, padding: 12, marginVertical: 8 }, errorTitle: { color: t.danger, fontSize: 14, fontWeight: '800', marginBottom: 4 },
});
