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
import { useFriendProfile, useRemoveFriend } from '../../hooks/useFriends';
import { THEME } from '../../ui/theme';
import { useCurrencyConversion } from '../../hooks/useCurrencyConversion';

export default function FriendDetailScreen() {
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
          <Text style={styles.friendName}>{friendName || 'Friend'}</Text>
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
          <ActivityIndicator color={THEME.accent} size="small" style={{ marginVertical: 16 }} />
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
      {friendSource !== 'group' && (
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.removeBtn}
            onPress={handleRemoveFriend}
            disabled={removeFriendMutation.isPending}
          >
            {removeFriendMutation.isPending ? (
              <ActivityIndicator color={THEME.danger} size="small" />
            ) : (
              <Text style={styles.removeBtnText}>Remove Friend</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: THEME.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  identity: { flex: 1 },
  friendName: { color: THEME.text, fontSize: 17, fontWeight: 'bold' },
  friendEmail: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
  friendPhone: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
  sourceBadge: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(99,102,241,0.15)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  sourceBadgeText: { color: THEME.primary, fontSize: 12, fontWeight: 'bold' },
  section: { padding: 20 },
  sectionTitle: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 14,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  emptyState: { alignItems: 'center', paddingVertical: 20 },
  emptyText: { color: THEME.textMuted, fontSize: 14 },
  retryBtn: { marginTop: 12, paddingHorizontal: 14, paddingVertical: 8 },
  retryText: { color: THEME.accent, fontSize: 13, fontWeight: '700' },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    marginBottom: 10,
  },
  groupName: { color: THEME.text, fontSize: 15, fontWeight: '600' },
  groupMeta: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
  groupInfo: { flex: 1, marginRight: 12 },
  balanceBlock: { alignItems: 'flex-end' },
  balanceAmount: { fontSize: 14, fontWeight: 'bold' },
  balanceLabel: { color: THEME.textMuted, fontSize: 10, marginTop: 2 },
  lent: { color: THEME.accent },
  owed: { color: THEME.danger },
  settled: { color: THEME.textMuted },
  removeBtn: {
    borderColor: THEME.danger,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  removeBtnText: { color: THEME.danger, fontSize: 15, fontWeight: 'bold' },
});
