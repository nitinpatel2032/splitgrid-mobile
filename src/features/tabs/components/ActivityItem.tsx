import React from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';

import { createStyles } from '../screens/activity.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

interface MutationLike {
  isPending: boolean;
  mutate: (...args: any[]) => void;
}
interface ActivityNotification {
  _id: string;
  isRead: boolean;
  activityId?: any;
}
interface ActivityItemModel {
  typeMeta: Record<string, { icon: string; title: string; tone: string; background: string }>;
  cleanDescription: (description: string, actor: string) => string;
  groupInvitations: any[];
  markOne: MutationLike;
  router: ReturnType<(typeof import('expo-router'))['useRouter']>;
  respondInvitation: MutationLike;
  refetchInvitations: () => unknown;
  restoreExpense: MutationLike;
  restoreGroup: MutationLike;
  restoreSettlement: MutationLike;
  permanentDeleteGroup: MutationLike;
}

export function ActivityItem({ item, model }: { item: ActivityNotification; model: ActivityItemModel }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { typeMeta: TYPE_META, cleanDescription, groupInvitations, markOne, router, respondInvitation, refetchInvitations, restoreExpense, restoreGroup, restoreSettlement, permanentDeleteGroup } = model;
  function renderActivityItem(item: ActivityNotification) {
    const activity = item.activityId || {};
    const actor = activity.userId?.name || 'Someone';
    const type = activity.type || '';
    const meta = TYPE_META[type] || { icon: '•', title: 'Activity updated', tone: theme.primary, background: theme.primarySoft };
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
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${meta.title}. ${cleanDescription(activity.description, actor)}`} style={[styles.card, !item.isRead && styles.unreadCard]} onPress={handleTap} activeOpacity={0.75}>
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
                    ? <ActivityIndicator color={theme.primary} size="small" />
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
  return renderActivityItem(item);
}
