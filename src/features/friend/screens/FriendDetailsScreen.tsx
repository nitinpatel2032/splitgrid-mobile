import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useFriendProfile, useRemoveFriend } from '../../../hooks/useFriends';

import { useCurrencyConversion } from '../../../hooks/useCurrencyConversion';
import { createStyles } from './[id].styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function FriendDetailScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams();
  const router = useRouter();
  const friendId = params.id as string;
  const passedFriendName = params.name as string;
  const passedFriendEmail = params.email as string;
  const friendSource = params.source as string; // 'friend' | 'group'

  const removeFriendMutation = useRemoveFriend();
  const { formatDisplayMinor } = useCurrencyConversion();

  const { data: profile, isLoading: groupsLoading, isError, refetch } = useFriendProfile(friendId);

  const friendName = profile?.friend?.name || passedFriendName;
  const friendEmail = profile?.friend?.email || passedFriendEmail;
  const sharedGroups = profile?.sharedGroups || [];
  const nameParts = (friendName || '').trim().split(/\s+/).filter(Boolean);
  const initials = nameParts.length > 1
    ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
    : (nameParts[0]?.[0] || friendEmail?.[0] || 'U').toUpperCase();

  const handleRemoveFriend = () => {
    Alert.alert(
      'Remove Friend',
      `Remove ${friendName} from your friends list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            removeFriendMutation.mutate(friendId, {
              onSuccess: () => {
                Alert.alert('Removed', `${friendName} has been removed.`);
                router.back();
              },
              onError: (err: any) => {
                Alert.alert('Error', err.response?.data?.error || 'Failed to remove friend');
              },
            });
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Stack.Screen options={{ title: friendName || 'Friend' }} />

      {/* Profile Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={styles.identity}>
          <Text style={styles.friendEmail}>{friendEmail}</Text>
          {!!profile?.friend?.username && <Text style={styles.friendPhone}>@{profile.friend.username}</Text>}
          {!!profile?.friend?.phone && <Text style={styles.friendPhone}>{profile.friend.phone}</Text>}
          {!!profile?.friend?.upiId && <Text style={styles.friendPhone}>UPI: {profile.friend.upiId}</Text>}
          {friendSource === 'group' && (
            <View style={styles.sourceBadge}>
              <Text style={styles.sourceBadgeText}>Shared Group Member</Text>
            </View>
          )}
        </View>
      </View>

      {/* Shared Groups */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Shared Groups {profile ? `(${profile.sharedGroupCount})` : ''}
        </Text>

        {groupsLoading ? (
          <ActivityIndicator color={theme.accent} size="small" style={{ marginVertical: 16 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Unable to load shared groups.</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : !sharedGroups || sharedGroups.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No shared groups found.</Text>
          </View>
        ) : (
          sharedGroups.map((g: any) => (
            <TouchableOpacity
              key={g.id}
              style={styles.groupRow}
              onPress={() => router.push(`/(group)/${g.id}`)}
            >
              <View style={styles.groupInfo}>
                <Text style={styles.groupName}>{g.name}</Text>
                <Text style={styles.groupMeta}>
                  {g.category?.toUpperCase()} · {g.memberCount} members
                </Text>
              </View>
              <View style={styles.balanceBlock}>
                <Text style={[
                  styles.balanceAmount,
                  g.balance > 0 ? styles.lent : g.balance < 0 ? styles.owed : styles.settled,
                ]}>
                  {formatDisplayMinor(Math.abs(g.balance), g.baseCurrency)}
                </Text>
                <Text style={styles.balanceLabel}>
                  {g.balance > 0 ? 'lent to friend' : g.balance < 0 ? 'you owe' : 'settled'}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Actions */}
      <View style={styles.section}>
          <TouchableOpacity
            style={styles.removeBtn}
            onPress={handleRemoveFriend}
            disabled={removeFriendMutation.isPending}
          >
            {removeFriendMutation.isPending ? (
              <ActivityIndicator color={theme.danger} size="small" />
            ) : (
              <Text style={styles.removeBtnText}>Remove Friend</Text>
            )}
          </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
