import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useNotifications, useMarkNotificationsRead } from '../../hooks/useExpenses';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';

const THEME = {
  background: '#0F0F1A',
  card: '#171725',
  border: '#292942',
  primary: '#6366F1',
  accent: '#14B8A6',
  text: '#F3F4F6',
  textMuted: '#9CA3AF',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
};

const TYPE_ICON: Record<string, string> = {
  expense_added: '💳',
  expense_updated: '✏️',
  expense_deleted: '🗑️',
  settlement_recorded: '✅',
  group_invitation: '👥',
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

  useEffect(() => {
    refetch();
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

    const handleTap = () => {
      if (!item.isRead) {
        markOneMutation.mutate(item._id);
      }

      // Navigate based on entity type and ID
      if (activity.entityModel === 'Expense' && activity.entityId) {
        router.push(`/(expense)/${activity.entityId}`);
      } else if (activity.groupId) {
        router.push(`/(group)/${activity.groupId}`);
      } else if (activity.entityModel === 'Group' && activity.entityId) {
        router.push(`/(group)/${activity.entityId}`);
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
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.header}>Activity</Text>
          {unreadCount > 0 && (
            <Text style={styles.unreadSubtitle}>{unreadCount} unread</Text>
          )}
        </View>
        {unreadCount > 0 && (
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
        )}
      </View>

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
