import React, { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useGroupInvitations,
  useMarkNotificationsRead,
  useNotifications,
  useRespondGroupInvitation,
  useRestoreExpense,
  useRestoreGroup,
  useRestoreSettlement,
} from '../../hooks/useExpenses';
import { api } from '../../services/api';
import { PageHeader } from '../../ui/PageHeader';
import { THEME } from '../../ui/theme';

type ActionFilter = 'all' | 'added' | 'edited' | 'deleted' | 'restored' | 'settlement' | 'members';

const ACTION_FILTERS: Array<{ value: ActionFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'added', label: 'Added' },
  { value: 'edited', label: 'Edited' },
  { value: 'deleted', label: 'Deleted' },
  { value: 'restored', label: 'Restored' },
  { value: 'settlement', label: 'Settlements' },
  { value: 'members', label: 'Members' },
];

const TYPE_META: Record<string, { icon: string; title: string; tone: string; background: string }> = {
  expense_added: { icon: '＋', title: 'Added expense', tone: '#16A34A', background: 'rgba(22,163,74,0.12)' },
  expense_edited: { icon: '✎', title: 'Edited expense', tone: '#F59E0B', background: 'rgba(245,158,11,0.12)' },
  expense_deleted: { icon: '×', title: 'Deleted expense', tone: '#EF4444', background: 'rgba(239,68,68,0.12)' },
  expense_restored: { icon: '↶', title: 'Restored expense', tone: '#22C55E', background: 'rgba(34,197,94,0.12)' },
  payment_reminder: { icon: '!', title: 'Payment reminder', tone: '#F59E0B', background: 'rgba(245,158,11,0.12)' },
  settlement_recorded: { icon: '✓', title: 'Recorded settlement', tone: '#14B8A6', background: 'rgba(20,184,166,0.12)' },
  settlement_deleted: { icon: '×', title: 'Deleted settlement', tone: '#EF4444', background: 'rgba(239,68,68,0.12)' },
  settlement_restored: { icon: '↶', title: 'Restored settlement', tone: '#22C55E', background: 'rgba(34,197,94,0.12)' },
  group_added: { icon: '＋', title: 'Created group', tone: '#6366F1', background: 'rgba(99,102,241,0.12)' },
  group_edited: { icon: '✎', title: 'Updated group', tone: '#F59E0B', background: 'rgba(245,158,11,0.12)' },
  group_closed: { icon: '✓', title: 'Closed group', tone: '#F59E0B', background: 'rgba(245,158,11,0.12)' },
  group_reopened: { icon: '↶', title: 'Reopened group', tone: '#22C55E', background: 'rgba(34,197,94,0.12)' },
  group_deleted: { icon: '×', title: 'Deleted group', tone: '#EF4444', background: 'rgba(239,68,68,0.12)' },
  group_restored: { icon: '↶', title: 'Restored group', tone: '#22C55E', background: 'rgba(34,197,94,0.12)' },
  member_added: { icon: '＋', title: 'Member joined', tone: '#6366F1', background: 'rgba(99,102,241,0.12)' },
  member_removed: { icon: '−', title: 'Member removed', tone: '#EF4444', background: 'rgba(239,68,68,0.12)' },
};

function actionMatches(type: string, filter: ActionFilter) {
  if (filter === 'all') return true;
  if (filter === 'settlement') return type.startsWith('settlement_');
  if (filter === 'members') return type.startsWith('member_');
  const suffix: Record<Exclude<ActionFilter, 'all' | 'settlement' | 'members'>, string[]> = {
    added: ['_added', 'group_added', 'settlement_recorded'],
    edited: ['_edited'],
    deleted: ['_deleted'],
    restored: ['_restored'],
  };
  return suffix[filter].some((value) => type.endsWith(value) || type === value);
}

function dateSection(dateValue?: string) {
  const value = dateValue ? new Date(dateValue) : new Date();
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const itemStart = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const difference = Math.round((start.getTime() - itemStart.getTime()) / 86400000);
  if (difference === 0) return 'Today';
  if (difference === 1) return 'Yesterday';
  return value.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: value.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

function cleanDescription(description: string, actor: string) {
  if (!description) return 'Activity details are unavailable.';
  const prefix = `${actor} `;
  const cleaned = description.startsWith(prefix) ? description.slice(prefix.length) : description;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function useMarkSingleNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { data } = await api.put(`/notifications/${notificationId}/read`);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export default function ActivityScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, isLoading, isRefetching, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useNotifications();
  const notifications = useMemo(() => data?.pages.flatMap((page) => page.items) || [], [data]);
  const { data: unreadData } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => (await api.get('/notifications/unread-count')).data.data as { count: number },
  });
  const { data: groupInvitations = [], refetch: refetchInvitations } = useGroupInvitations();
  const markAllRead = useMarkNotificationsRead();
  const markOne = useMarkSingleNotificationRead();
  const respondInvitation = useRespondGroupInvitation();
  const restoreExpense = useRestoreExpense();
  const restoreGroup = useRestoreGroup();
  const restoreSettlement = useRestoreSettlement();
  const permanentDeleteGroup = useMutation({
    mutationFn: async ({ groupId, confirmation }: { groupId: string; confirmation: string }) => {
      const { data } = await api.delete(`/groups/${groupId}/permanent`, { data: { confirmation } });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
    },
  });
  const [actionFilter, setActionFilter] = useState<ActionFilter>('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const clearActivity = useMutation({
    mutationFn: async (scope: 'today' | 'last7days' | 'last30days' | 'all') => (await api.delete('/notifications', { data: { scope } })).data.data,
    onSuccess: () => {
      setClearOpen(false);
      queryClient.removeQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    },
    onError: (error: any) => Alert.alert('Unable to clear activity', error.response?.data?.error || 'Please try again.'),
  });

  const confirmClear = (scope: 'today' | 'last7days' | 'last30days' | 'all', label: string) => {
    Alert.alert('Clear activity?', `${label} will be hidden from your Activity feed. Your expenses, settlements, groups and balances will not be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => clearActivity.mutate(scope) },
    ]);
  };

  const unreadCount = unreadData?.count || 0;
  const groups = useMemo(() => {
    const map = new Map<string, string>();
    notifications.forEach((item: any) => {
      const activity = item.activityId;
      if (activity?.groupId && activity?.groupName) map.set(String(activity.groupId), activity.groupName);
    });
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [notifications]);

  const filtered = useMemo(() => notifications.filter((item: any) => {
    const activity = item.activityId || {};
    return actionMatches(activity.type || '', actionFilter)
      && (groupFilter === 'all' || String(activity.groupId) === groupFilter)
      && (!unreadOnly || !item.isRead)
      && (!mineOnly || activity.isOwnActivity);
  }), [notifications, actionFilter, groupFilter, unreadOnly, mineOnly]);

  const sections = useMemo(() => {
    const map = new Map<string, any[]>();
    filtered.forEach((item: any) => {
      const title = dateSection(item.activityId?.createdAt);
      map.set(title, [...(map.get(title) || []), item]);
    });
    return Array.from(map, ([title, data]) => ({ title, data }));
  }, [filtered]);

  const resetFilters = () => {
    setActionFilter('all');
    setGroupFilter('all');
    setUnreadOnly(false);
    setMineOnly(false);
  };
  const hasFilters = actionFilter !== 'all' || groupFilter !== 'all' || unreadOnly || mineOnly;

  const renderActivityItem = ({ item }: any) => {
    const activity = item.activityId || {};
    const actor = activity.userId?.name || 'Someone';
    const type = activity.type || '';
    const meta = TYPE_META[type] || { icon: '•', title: 'Activity updated', tone: THEME.primary, background: 'rgba(99,102,241,0.12)' };
    const pendingInvitation = groupInvitations.find((invitation: any) => invitation.membershipId === activity.entityId);
    const time = new Date(activity.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isDeleted = type.endsWith('_deleted') && !activity.isRestored;
    const restorePending = restoreExpense.isPending || restoreGroup.isPending || restoreSettlement.isPending;
    const canPermanentlyDelete = type === 'group_deleted' && !activity.isRestored && activity.canRestore;

    const handleTap = () => {
      if (!item.isRead) markOne.mutate(item._id);
      if (pendingInvitation) return router.push('/(tabs)/dashboard');
      if (activity.entityModel === 'Expense' && activity.entityId && !isDeleted) {
        return router.push(`/(expense)/${activity.entityId}`);
      }
      if (activity.groupId) return router.push(`/(group)/${activity.groupId}`);
      return undefined;
    };

    return (
      <TouchableOpacity style={[styles.card, !item.isRead && styles.unreadCard]} onPress={handleTap} activeOpacity={0.75}>
        <View style={[styles.icon, { backgroundColor: meta.background }]}>
          <Text style={[styles.iconText, { color: meta.tone }]}>{meta.icon}</Text>
        </View>
        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{meta.title}</Text>
            <Text style={styles.time}>{time}</Text>
          </View>
          <Text style={styles.detail}>{cleanDescription(activity.description, actor)}</Text>
          <View style={styles.contextRow}>
            <Text style={styles.contextText}>{activity.isOwnActivity ? 'You' : actor}</Text>
            {activity.groupName ? (
              <>
                <Text style={styles.contextDot}>•</Text>
                <Text style={styles.groupName} numberOfLines={1}>{activity.groupName}</Text>
              </>
            ) : null}
            {!item.isRead && <View style={styles.newBadge}><Text style={styles.newText}>NEW</Text></View>}
          </View>

          {pendingInvitation && (
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.secondaryButton}
                disabled={respondInvitation.isPending}
                onPress={(event) => {
                  event.stopPropagation();
                  respondInvitation.mutate({ membershipId: pendingInvitation.membershipId, action: 'reject' });
                }}
              >
                <Text style={styles.secondaryText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryButton}
                disabled={respondInvitation.isPending}
                onPress={(event) => {
                  event.stopPropagation();
                  respondInvitation.mutate(
                    { membershipId: pendingInvitation.membershipId, action: 'accept' },
                    {
                      onSuccess: () => {
                        refetchInvitations();
                        if (!item.isRead) markOne.mutate(item._id);
                        const id = pendingInvitation.group?._id || activity.groupId;
                        if (id) router.push(`/(group)/${id}`);
                      },
                    },
                  );
                }}
              >
                {respondInvitation.isPending
                  ? <ActivityIndicator color="#FFFFFF" size="small" />
                  : <Text style={styles.primaryText}>Accept & join</Text>}
              </TouchableOpacity>
            </View>
          )}

          {type.endsWith('_deleted') && (
            <View style={styles.restoreRow}>
              {activity.isRestored ? (
                <View style={styles.restoredBadge}><Text style={styles.restoredText}>Already restored</Text></View>
              ) : activity.canRestore ? (
                <TouchableOpacity
                  style={styles.restoreButton}
                  disabled={restorePending}
                  onPress={(event) => {
                    event.stopPropagation();
                    const mutation = activity.entityModel === 'Group'
                      ? restoreGroup
                      : activity.entityModel === 'Settlement' ? restoreSettlement : restoreExpense;
                    mutation.mutate(activity.entityId, {
                      onError: (error: any) => Alert.alert('Restore failed', error.response?.data?.error || 'Unable to restore this item.'),
                    });
                  }}
                >
                  {restorePending
                    ? <ActivityIndicator color={THEME.primary} size="small" />
                    : <Text style={styles.restoreText}>↶ Restore {activity.entityModel?.toLowerCase()}</Text>}
                </TouchableOpacity>
              ) : (
                <Text style={styles.unavailableText}>Only the owner can restore this item</Text>
              )}
              {canPermanentlyDelete && (
                <TouchableOpacity
                  style={styles.deleteForeverButton}
                  disabled={permanentDeleteGroup.isPending}
                  onPress={(event) => {
                    event.stopPropagation();
                    const groupName = activity.groupName;
                    if (!groupName || !activity.entityId) {
                      Alert.alert('Unable to delete', 'Group information is unavailable. Refresh Activity and try again.');
                      return;
                    }
                    Alert.alert(
                      'Delete group forever?',
                      `This permanently removes “${groupName}” and all its expenses, settlements, members, invitations and activity. This cannot be undone.`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete forever',
                          style: 'destructive',
                          onPress: () => permanentDeleteGroup.mutate(
                            { groupId: activity.entityId, confirmation: groupName },
                            { onError: (error: any) => Alert.alert('Deletion failed', error.response?.data?.error || 'Unable to permanently delete this group.') },
                          ),
                        },
                      ],
                    );
                  }}
                >
                  {permanentDeleteGroup.isPending
                    ? <ActivityIndicator color="#EF4444" size="small" />
                    : <Text style={styles.deleteForeverText}>Delete forever</Text>}
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <PageHeader
        title="Activity"
        subtitle={`${filtered.length} event${filtered.length === 1 ? '' : 's'}${unreadCount ? ` • ${unreadCount} unread` : ''}`}
        right={<View style={styles.headerActions}>
          {!!unreadCount && <TouchableOpacity style={styles.markReadButton} onPress={() => markAllRead.mutate(undefined)} disabled={markAllRead.isPending}>
            <Text style={styles.markReadText}>Mark read</Text>
          </TouchableOpacity>}
          <TouchableOpacity style={styles.manageButton} onPress={() => setClearOpen(true)}><Text style={styles.manageText}>Clear</Text></TouchableOpacity>
        </View>}
      />

      <View style={styles.filters}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {ACTION_FILTERS.map((filter) => (
            <TouchableOpacity
              key={filter.value}
              style={[styles.chip, actionFilter === filter.value && styles.chipActive]}
              onPress={() => setActionFilter(filter.value)}
            >
              <Text style={[styles.chipText, actionFilter === filter.value && styles.chipTextActive]}>{filter.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity style={[styles.chip, groupFilter === 'all' && styles.chipActive]} onPress={() => setGroupFilter('all')}>
            <Text style={[styles.chipText, groupFilter === 'all' && styles.chipTextActive]}>All groups</Text>
          </TouchableOpacity>
          {groups.map((group) => (
            <TouchableOpacity key={group.id} style={[styles.chip, groupFilter === group.id && styles.chipActive]} onPress={() => setGroupFilter(group.id)}>
              <Text style={[styles.chipText, groupFilter === group.id && styles.chipTextActive]}>{group.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={styles.quickRow}>
          <TouchableOpacity style={[styles.quickChip, mineOnly && styles.quickChipActive]} onPress={() => setMineOnly((value) => !value)}>
            <Text style={[styles.quickText, mineOnly && styles.quickTextActive]}>My activity</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.quickChip, unreadOnly && styles.quickChipActive]} onPress={() => setUnreadOnly((value) => !value)}>
            <Text style={[styles.quickText, unreadOnly && styles.quickTextActive]}>Unread only</Text>
          </TouchableOpacity>
          {hasFilters && (
            <TouchableOpacity onPress={resetFilters}><Text style={styles.clearText}>Clear filters</Text></TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={THEME.accent} size="large" />
          <Text style={styles.loading}>Loading your history…</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item._id}
          renderItem={renderActivityItem}
          renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={THEME.accent} />}
          onEndReached={() => { if (hasNextPage && !isFetchingNextPage) void fetchNextPage(); }}
          onEndReachedThreshold={0.45}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={THEME.accent} style={{ marginVertical: 18 }} /> : null}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>◎</Text>
              <Text style={styles.emptyTitle}>{hasFilters ? 'No matching activity' : 'No activity yet'}</Text>
              <Text style={styles.emptyText}>
                {hasFilters ? 'Try another group or action filter.' : 'Expense, settlement and group changes will appear here.'}
              </Text>
              {hasFilters && <TouchableOpacity style={styles.emptyButton} onPress={resetFilters}><Text style={styles.emptyButtonText}>Clear filters</Text></TouchableOpacity>}
            </View>
          }
        />
      )}
      <Modal visible={clearOpen} transparent animationType="fade" onRequestClose={() => !clearActivity.isPending && setClearOpen(false)}>
        <TouchableOpacity activeOpacity={1} style={styles.clearBackdrop} onPress={() => !clearActivity.isPending && setClearOpen(false)}>
          <View style={styles.clearModal} onStartShouldSetResponder={() => true}>
            <View style={styles.clearHandle} />
            <Text style={styles.clearTitle}>Clear activity</Text>
            <Text style={styles.clearDescription}>Choose what to hide from your feed. Financial data and the system audit trail remain safe.</Text>
            {[
              { scope: 'today' as const, title: 'Today', detail: 'Hide activity from today only' },
              { scope: 'last7days' as const, title: 'Last 7 days', detail: 'Hide the most recent week' },
              { scope: 'last30days' as const, title: 'Last 30 days', detail: 'Hide the most recent month' },
              { scope: 'all' as const, title: 'All activity', detail: 'Start with an empty Activity feed' },
            ].map((option) => <TouchableOpacity key={option.scope} style={[styles.clearOption, option.scope === 'all' && styles.clearOptionDanger]} disabled={clearActivity.isPending} onPress={() => confirmClear(option.scope, option.title)}>
              <View style={{ flex: 1 }}><Text style={[styles.clearOptionTitle, option.scope === 'all' && styles.clearOptionDangerText]}>{option.title}</Text><Text style={styles.clearOptionDetail}>{option.detail}</Text></View><Text style={styles.clearChevron}>›</Text>
            </TouchableOpacity>)}
            <TouchableOpacity style={styles.clearClose} disabled={clearActivity.isPending} onPress={() => setClearOpen(false)}><Text style={styles.clearCloseText}>Cancel</Text></TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  markReadButton: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: 'rgba(99,102,241,0.12)' },
  markReadText: { color: THEME.primary, fontSize: 12, fontWeight: '800' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  manageButton: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(239,68,68,0.35)', backgroundColor: 'rgba(239,68,68,0.08)' },
  manageText: { color: THEME.danger, fontSize: 12, fontWeight: '800' },
  filters: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: THEME.border, backgroundColor: THEME.card },
  filterScroll: { paddingHorizontal: 14, gap: 8, paddingBottom: 8 },
  chip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 17, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.background },
  chipActive: { borderColor: THEME.primary, backgroundColor: THEME.primary },
  chipText: { color: THEME.textMuted, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  quickRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 },
  quickChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7, backgroundColor: THEME.background },
  quickChipActive: { backgroundColor: 'rgba(99,102,241,0.14)' },
  quickText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  quickTextActive: { color: THEME.primary },
  clearText: { color: THEME.danger, fontSize: 11, fontWeight: '700', marginLeft: 2 },
  clearBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.72)' },
  clearModal: { paddingHorizontal: 18, paddingTop: 9, paddingBottom: 20, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  clearHandle: { width: 38, height: 4, alignSelf: 'center', borderRadius: 2, backgroundColor: THEME.border, marginBottom: 15 },
  clearTitle: { color: THEME.text, fontSize: 19, fontWeight: '900' },
  clearDescription: { color: THEME.textMuted, fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 8 },
  clearOption: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, paddingVertical: 9, marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.background },
  clearOptionDanger: { borderColor: 'rgba(239,68,68,0.35)', backgroundColor: 'rgba(239,68,68,0.07)' },
  clearOptionTitle: { color: THEME.text, fontSize: 14, fontWeight: '800' },
  clearOptionDangerText: { color: THEME.danger },
  clearOptionDetail: { color: THEME.textMuted, fontSize: 11, marginTop: 2 },
  clearChevron: { color: THEME.textMuted, fontSize: 24, marginLeft: 10 },
  clearClose: { minHeight: 45, alignItems: 'center', justifyContent: 'center', marginTop: 14, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.background },
  clearCloseText: { color: THEME.textMuted, fontSize: 13, fontWeight: '800' },
  list: { paddingHorizontal: 14, paddingBottom: 32 },
  sectionTitle: { color: THEME.textMuted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.7, paddingTop: 16, paddingBottom: 8 },
  card: { flexDirection: 'row', padding: 12, marginBottom: 8, borderRadius: 12, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  unreadCard: { borderLeftWidth: 3, borderLeftColor: THEME.primary, backgroundColor: 'rgba(99,102,241,0.045)' },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  iconText: { fontSize: 21, fontWeight: '700' },
  content: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, color: THEME.text, fontSize: 14, fontWeight: '800' },
  time: { color: THEME.textMuted, fontSize: 10 },
  detail: { color: THEME.text, opacity: 0.85, fontSize: 13, lineHeight: 18, marginTop: 3 },
  contextRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7, minHeight: 18 },
  contextText: { color: THEME.textMuted, fontSize: 11 },
  contextDot: { color: THEME.textMuted, fontSize: 11, marginHorizontal: 5 },
  groupName: { flexShrink: 1, color: THEME.primary, fontSize: 11, fontWeight: '700' },
  newBadge: { marginLeft: 'auto', backgroundColor: THEME.primary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  newText: { color: '#FFFFFF', fontSize: 8, fontWeight: '900' },
  actionRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 11 },
  secondaryButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: THEME.border },
  secondaryText: { color: THEME.textMuted, fontSize: 12, fontWeight: '700' },
  primaryButton: { minWidth: 100, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: THEME.primary },
  primaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  restoreRow: { marginTop: 10, alignItems: 'flex-start' },
  restoreButton: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(99,102,241,0.35)', backgroundColor: 'rgba(99,102,241,0.1)' },
  restoreText: { color: THEME.primary, fontSize: 12, fontWeight: '800' },
  restoredBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, backgroundColor: 'rgba(34,197,94,0.12)' },
  restoredText: { color: '#22C55E', fontSize: 11, fontWeight: '800' },
  deleteForeverButton: { minHeight: 34, justifyContent: 'center', marginTop: 8, paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)', backgroundColor: 'rgba(239,68,68,0.1)' },
  deleteForeverText: { color: '#EF4444', fontSize: 12, fontWeight: '800' },
  unavailableText: { color: THEME.textMuted, fontSize: 10, fontStyle: 'italic' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loading: { color: THEME.textMuted, marginTop: 10 },
  empty: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 70 },
  emptyIcon: { color: THEME.textMuted, fontSize: 44, marginBottom: 12 },
  emptyTitle: { color: THEME.text, fontSize: 18, fontWeight: '800' },
  emptyText: { color: THEME.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  emptyButton: { marginTop: 14, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, backgroundColor: THEME.primary },
  emptyButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
});
