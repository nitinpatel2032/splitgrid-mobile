import { formatDate } from '../../../utils/dateTime';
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
} from '../../../hooks/useExpenses';
import { api } from '../../../services/api';
import { PageHeader } from '../../../ui/PageHeader';

import { createStyles } from './activity.styles';
import { ActivityItem } from '../components/ActivityItem';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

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
  group_added: { icon: '＋', title: 'Created group', tone: '#0F9488', background: 'rgba(15,148,136,0.12)' },
  group_edited: { icon: '✎', title: 'Updated group', tone: '#F59E0B', background: 'rgba(245,158,11,0.12)' },
  group_closed: { icon: '✓', title: 'Closed group', tone: '#F59E0B', background: 'rgba(245,158,11,0.12)' },
  group_reopened: { icon: '↶', title: 'Reopened group', tone: '#22C55E', background: 'rgba(34,197,94,0.12)' },
  group_deleted: { icon: '×', title: 'Deleted group', tone: '#EF4444', background: 'rgba(239,68,68,0.12)' },
  group_restored: { icon: '↶', title: 'Restored group', tone: '#22C55E', background: 'rgba(34,197,94,0.12)' },
  member_added: { icon: '＋', title: 'Member joined', tone: '#0F9488', background: 'rgba(15,148,136,0.12)' },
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
  return formatDate(dateValue || new Date());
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
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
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
  const [filtersOpen, setFiltersOpen] = useState(false);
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
  const advancedFilterCount = Number(groupFilter !== 'all') + Number(unreadOnly) + Number(mineOnly);



  const activityItemModel = { typeMeta: TYPE_META, cleanDescription, groupInvitations, markOne, router, respondInvitation, refetchInvitations, restoreExpense, restoreGroup, restoreSettlement, permanentDeleteGroup };

  return (
    <View style={styles.container}>
      <PageHeader
        title="Activity"
        subtitle={`${filtered.length} event${filtered.length === 1 ? '' : 's'}${unreadCount ? ` • ${unreadCount} unread` : ''}`}
        right={<View style={styles.headerActions}>
          {!!unreadCount && <TouchableOpacity style={styles.markReadButton} onPress={() => markAllRead.mutate(undefined)} disabled={markAllRead.isPending}>
            <Text style={styles.markReadText}>Mark read</Text>
          </TouchableOpacity>}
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
        <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: filtersOpen }} style={styles.moreFilters} onPress={() => setFiltersOpen((open) => !open)}>
          <View style={{ flex: 1 }}><Text style={styles.moreFiltersTitle}>More filters</Text><Text style={styles.moreFiltersHint}>{advancedFilterCount ? advancedFilterCount + ' active' : 'Group, ownership and unread status'}</Text></View>
          <Text style={styles.moreFiltersArrow}>{filtersOpen ? '-' : '+'}</Text>
        </TouchableOpacity>
        {filtersOpen ? <>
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
            {hasFilters ? <TouchableOpacity onPress={resetFilters}><Text style={styles.clearText}>Reset</Text></TouchableOpacity> : null}
            <TouchableOpacity style={styles.manageInline} onPress={() => setClearOpen(true)}><Text style={styles.manageText}>Clear activity</Text></TouchableOpacity>
          </View>
        </> : null}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.accent} size="large" />
          <Text style={styles.loading}>Loading your history…</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => <ActivityItem item={item} model={activityItemModel} />}
          renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.accent} />}
          onEndReached={() => { if (hasNextPage && !isFetchingNextPage) void fetchNextPage(); }}
          onEndReachedThreshold={0.45}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={theme.accent} style={{ marginVertical: 18 }} /> : null}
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
