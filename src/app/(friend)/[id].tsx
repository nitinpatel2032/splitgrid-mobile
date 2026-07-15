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
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useRemoveFriend } from '../../hooks/useFriends';
import { THEME } from '../../ui/theme';

export default function FriendDetailScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const friendId = params.id as string;
  const friendName = params.name as string;
  const friendEmail = params.email as string;
  const friendSource = params.source as string; // 'friend' | 'group'

  const removeFriendMutation = useRemoveFriend();

  // Fetch shared groups between current user and this friend
  const { data: sharedGroups, isLoading: groupsLoading } = useQuery({
    queryKey: ['shared-groups', friendId],
    queryFn: async () => {
      const { data } = await api.get('/groups');
      const myGroups: any[] = data.data || [];
      const shared: any[] = [];
      for (const g of myGroups) {
        try {
          const details = await api.get(`/groups/${g._id}`);
          const members: any[] = details.data?.data?.members || [];
          const isMember = members.some(
            (m: any) => m.email === friendEmail || m.id === friendId
          );
          if (isMember) shared.push({ ...g, members });
        } catch { }
      }
      return shared;
    },
    enabled: !!friendId,
  });

  const initials = (friendName || friendEmail || 'U').substring(0, 2).toUpperCase();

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
        <Text style={styles.friendName}>{friendName || 'Friend'}</Text>
        <Text style={styles.friendEmail}>{friendEmail}</Text>
        {friendSource === 'group' && (
          <View style={styles.sourceBadge}>
            <Text style={styles.sourceBadgeText}>Shared Group Member</Text>
          </View>
        )}
      </View>

      <View style={styles.chatSection}>
        <TouchableOpacity
          style={styles.chatBtn}
          onPress={() => router.push({
            pathname: '/(friend)/chat',
            params: { id: friendId, name: friendName, email: friendEmail },
          })}
        >
          <Text style={styles.chatBtnText}>Chat with {friendName || 'Friend'}</Text>
        </TouchableOpacity>
      </View>

      {/* Shared Groups */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Shared Groups</Text>

        {groupsLoading ? (
          <ActivityIndicator color={THEME.accent} size="small" style={{ marginVertical: 16 }} />
        ) : !sharedGroups || sharedGroups.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No shared groups found.</Text>
          </View>
        ) : (
          sharedGroups.map((g: any) => (
            <TouchableOpacity
              key={g._id}
              style={styles.groupRow}
              onPress={() => router.push(`/(group)/${g._id}`)}
            >
              <View>
                <Text style={styles.groupName}>{g.name}</Text>
                <Text style={styles.groupMeta}>
                  {g.category?.toUpperCase()} • {g.memberCount ?? g.members?.length ?? '?'} members
                </Text>
              </View>
              <Text style={styles.groupArrow}>›</Text>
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
    alignItems: 'center',
    paddingVertical: 28,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: THEME.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: THEME.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: 'bold' },
  friendName: { color: THEME.text, fontSize: 22, fontWeight: 'bold' },
  friendEmail: { color: THEME.textMuted, fontSize: 14, marginTop: 4 },
  sourceBadge: {
    marginTop: 10,
    backgroundColor: 'rgba(99,102,241,0.15)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  sourceBadgeText: { color: THEME.primary, fontSize: 12, fontWeight: 'bold' },
  chatSection: { paddingHorizontal: 20, paddingTop: 18 },
  chatBtn: { backgroundColor: THEME.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  chatBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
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
  groupArrow: { color: THEME.accent, fontSize: 22, fontWeight: 'bold' },
  removeBtn: {
    borderColor: THEME.danger,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  removeBtnText: { color: THEME.danger, fontSize: 15, fontWeight: 'bold' },
});
