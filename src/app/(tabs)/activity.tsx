import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import {
  useGroupInvitations,
  useMarkNotificationsRead,
  useNotifications,
  useRestoreExpense,
  useRestoreGroup,
  useRestoreSettlement,
  useRespondGroupInvitation,
} from '../../hooks/useExpenses';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { PageHeader } from '../../ui/PageHeader';
import { THEME } from '../../ui/theme';

const TYPE_ICON: Record<string, string> = {
  expense_added: '💳',
  expense_updated: '✏️',
  expense_deleted: '🗑️',
  expense_restored: '↩️',
  settlement_recorded: '✅',
  group_invitation: '👥',
  member_added: '👥',
  friend_message: '💬',
  friend_request: '🤝',
  comment_added: '💬',
  default: '🔔',
};

function useMarkSingleNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { data } = await api.put(`/notifications/${notificationId}/read`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export default function ActivityScreen() {
  const router = useRouter();
  const { data: notifications, isLoading, refetch } = useNotifications();
  const markAllReadMutation = useMarkNotificationsRead();
  const markOneMutation = useMarkSingleNotificationRead();
  const { data: groupInvitations, refetch: refetchInvitations } = useGroupInvitations();
  const respondInvitation = useRespondGroupInvitation();
  const restoreExpense = useRestoreExpense();
  const restoreGroup = useRestoreGroup();
  const restoreSettlement = useRestoreSettlement();

  useEffect(() => {
    refetch();
    refetchInvitations();
  }, []);

  const unreadCount = Array.isArray(notifications)
    ? notifications.filter((n: any) => !n.isRead).length
    : 0;

  const renderActivityItem = ({ item }: any) => {
    const activity = item.activityId || {};
    const actor = activity.userId?.name || 'Someone';
    const activityType: string = activity.type || 'default';
    const icon = TYPE_ICON[activityType] || TYPE_ICON.default;
    const rawTime = activity.createdAt ? new Date(activity.createdAt) : new Date();
    const formattedTime = rawTime.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    }) + ' · ' + rawTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const pendingInvitation = Array.isArray(groupInvitations)
      ? groupInvitations.find((invitation: any) => invitation.membershipId === activity.entityId)
      : undefined;
    const isGroupInvitation = activityType === 'group_invitation'
      || !!pendingInvitation
      || (activityType === 'member_added' && /invited.+join/i.test(activity.description || ''));
    const isDeletedExpense = activityType === 'expense_deleted' && !activity.isRestored;

    const handleTap = () => {
      if (!item.isRead) {
        markOneMutation.mutate(item._id);
      }

      // Navigate based on entity type and ID
      if (isGroupInvitation) {
        router.push('/(tabs)/dashboard');
      } else if (activityType === 'friend_message' && activity.userId?._id) {
        router.push({
          pathname: '/(friend)/chat',
          params: {
            id: activity.userId._id,
            name: activity.userId.name || 'Friend',
          },
        });
      } else if (activity.entityModel === 'Expense' && activity.entityId && !isDeletedExpense) {
        router.push(`/(expense)/${activity.entityId}`);
      } else if (activity.groupId) {
        router.push(`/(group)/${activity.groupId}`);
      } else if (activity.entityModel === 'Group') {
        // Group activities may use entityId for a membership/invitation record.
        // Without a real groupId, return to the groups list instead of opening an invalid route.
        router.push('/(tabs)/dashboard');
      }
    };

    return (
      <TouchableOpacity
        style={[styles.activityCard, !item.isRead && styles.unreadCard]}
        onPress={handleTap}
        activeOpacity={item.isRead ? 1 : 0.7}
      >
        {/* Unread indicator dot */}
        {!item.isRead && <View style={styles.unreadDot} />}

        <View style={styles.cardInner}>
          {/* Icon bubble */}
          <View style={[styles.iconBubble, !item.isRead && styles.iconBubbleUnread]}>
            <Text style={styles.iconText}>{icon}</Text>
          </View>

          {/* Content */}
          <View style={styles.cardContent}>
            <View style={styles.activityHeader}>
              <Text style={[styles.actorName, !item.isRead && { color: THEME.text }]}>
                {actor}
              </Text>
              <Text style={styles.timestamp}>{formattedTime}</Text>
            </View>
            <Text style={styles.descriptionText}>
              {activity.description || 'Performed an activity'}
            </Text>
            {!item.isRead && (
              <Text style={styles.tapToRead}>Tap to mark as read</Text>
            )}
            {pendingInvitation && (
              <View style={styles.invitationActions}>
                <TouchableOpacity
                  style={styles.declineInviteButton}
                  disabled={respondInvitation.isPending}
                  onPress={(event) => {
                    event.stopPropagation();
                    respondInvitation.mutate(
                      { membershipId: pendingInvitation.membershipId, action: 'reject' },
                      { onSuccess: () => refetchInvitations() },
                    );
                  }}
                >
                  <Text style={styles.declineInviteText}>Decline</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.acceptInviteButton}
                  disabled={respondInvitation.isPending}
                  onPress={(event) => {
                    event.stopPropagation();
                    respondInvitation.mutate(
                      { membershipId: pendingInvitation.membershipId, action: 'accept' },
                      {
                        onSuccess: () => {
                          refetchInvitations();
                          if (!item.isRead) markOneMutation.mutate(item._id);
                          const invitedGroupId = pendingInvitation.group?._id || activity.groupId;
                          if (invitedGroupId) router.push(`/(group)/${invitedGroupId}`);
                          else router.push('/(tabs)/dashboard');
                        },
                      },
                    );
                  }}
                >
                  {respondInvitation.isPending
                    ? <ActivityIndicator color="#FFFFFF" size="small" />
                    : <Text style={styles.acceptInviteText}>Accept & Join</Text>}
                </TouchableOpacity>
              </View>
            )}
            {['expense_deleted', 'group_deleted', 'settlement_deleted'].includes(activityType) && (
              <View style={styles.restoreRow}>
                {activity.isRestored ? (
                  <View style={styles.restoredBadge}>
                    <Text style={styles.restoredText}>Restored</Text>
                  </View>
                ) : activity.canRestore ? (
                  <TouchableOpacity
                    style={styles.restoreButton}
                    disabled={restoreExpense.isPending || restoreGroup.isPending || restoreSettlement.isPending}
                    onPress={(event) => {
                      event.stopPropagation();
                      const mutation = activity.entityModel === 'Group'
                        ? restoreGroup
                        : activity.entityModel === 'Settlement'
                          ? restoreSettlement
                          : restoreExpense;
                      mutation.mutate(activity.entityId, {
                        onError: (error: any) => {
                          Alert.alert(
                            'Restore failed',
                            error.response?.data?.error || error.message || 'The transaction could not be restored.',
                          );
                        },
                      });
                    }}
                  >
                    {(restoreExpense.isPending || restoreGroup.isPending || restoreSettlement.isPending) ? (
                      <ActivityIndicator color={THEME.primary} size="small" />
                    ) : (
                      <Text style={styles.restoreButtonText}>
                        {activity.entityModel === 'Group' ? 'Restore group' : activity.entityModel === 'Settlement' ? 'Restore settlement' : 'Restore expense'}
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <PageHeader
        title="Activity"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : 'You are all caught up'}
        right={unreadCount > 0 ? (
          <TouchableOpacity
            style={styles.markReadBtn}
            onPress={() => markAllReadMutation.mutate(undefined)}
            disabled={markAllReadMutation.isPending}
          >
            {markAllReadMutation.isPending ? (
              <ActivityIndicator color={THEME.accent} size="small" />
            ) : (
              <Text style={styles.markReadText}>Mark All Read</Text>
            )}
          </TouchableOpacity>
        ) : undefined}
      />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.accent} />
          <Text style={styles.loadingText}>Loading activity...</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item._id}
          renderItem={renderActivityItem}
          contentContainerStyle={styles.listContainer}
          onRefresh={refetch}
          refreshing={isLoading}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={styles.emptyTitle}>All caught up!</Text>
              <Text style={styles.emptySubtitle}>
                Activity from your groups and friends will appear here.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    backgroundColor: THEME.card,
  },
  header: { color: THEME.text, fontSize: 22, fontWeight: 'bold' },
  unreadSubtitle: { color: THEME.primary, fontSize: 12, marginTop: 2 },
  markReadBtn: {
    backgroundColor: 'rgba(99,102,241,0.12)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.3)',
  },
  markReadText: { color: THEME.primary, fontWeight: 'bold', fontSize: 12 },
  invitationActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12, gap: 8 },
  declineInviteButton: { borderWidth: 1, borderColor: THEME.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  declineInviteText: { color: THEME.textMuted, fontSize: 12, fontWeight: '700' },
  acceptInviteButton: { minWidth: 100, alignItems: 'center', backgroundColor: THEME.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  acceptInviteText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  restoreRow: { flexDirection: 'row', marginTop: 10 },
  restoreButton: {
    minHeight: 34,
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(99,102,241,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.35)',
  },
  restoreButtonText: { color: THEME.primary, fontSize: 12, fontWeight: '800' },
  restoredBadge: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(34,197,94,0.12)',
  },
  restoredText: { color: '#22C55E', fontSize: 12, fontWeight: '800' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: THEME.textMuted, marginTop: 12, fontSize: 15 },
  listContainer: { padding: 16, paddingBottom: 32 },
  activityCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    marginBottom: 10,
    overflow: 'hidden',
  },
  unreadCard: {
    borderColor: 'rgba(99,102,241,0.5)',
    backgroundColor: 'rgba(99,102,241,0.05)',
  },
  unreadDot: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.primary,
  },
  cardInner: { flexDirection: 'row', alignItems: 'flex-start' },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconBubbleUnread: {
    backgroundColor: 'rgba(99,102,241,0.1)',
    borderColor: THEME.primary,
  },
  iconText: { fontSize: 18 },
  cardContent: { flex: 1 },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  actorName: { color: THEME.textMuted, fontWeight: '600', fontSize: 13 },
  timestamp: { color: THEME.textMuted, fontSize: 11 },
  descriptionText: { color: THEME.text, fontSize: 14, lineHeight: 20 },
  tapToRead: { color: THEME.primary, fontSize: 11, marginTop: 6, fontStyle: 'italic' },
  emptyState: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { color: THEME.text, fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  emptySubtitle: { color: THEME.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
