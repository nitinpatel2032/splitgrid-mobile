import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../services/api';
import { useQueryClient } from '@tanstack/react-query';
import { useFriendsList } from '../../hooks/useFriends';

const THEME = {
  background: '#0F0F1A',
  card: '#171725',
  border: '#292942',
  primary: '#6366F1',
  accent: '#14B8A6',
  text: '#F3F4F6',
  textMuted: '#9CA3AF',
  success: '#10B981',
  danger: '#EF4444',
};

const CATEGORIES = ['trip', 'home', 'couple', 'event', 'office', 'other'];
const CATEGORY_ICONS: Record<string, string> = {
  trip: '✈️',
  home: '🏠',
  couple: '💑',
  event: '🎉',
  office: '💼',
  other: '📦',
};

export default function CreateGroupScreen() {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'trip' | 'home' | 'couple' | 'event' | 'office' | 'other'>('trip');
  const [baseCurrency, setBaseCurrency] = useState('INR');
  const [simplifyDebts, setSimplifyDebts] = useState(true);
  const [loading, setLoading] = useState(false);
  const [selectedFriendIds, setSelectedFriendIds] = useState<Set<string>>(new Set());

  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: friends, isLoading: friendsLoading } = useFriendsList();

  const toggleFriend = (friendId: string) => {
    setSelectedFriendIds((prev) => {
      const next = new Set(prev);
      if (next.has(friendId)) {
        next.delete(friendId);
      } else {
        next.add(friendId);
      }
      return next;
    });
  };

  const handleCreateGroup = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a group name');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/groups', {
        name: name.trim(),
        category,
        baseCurrency,
        simplifyDebts,
      });

      const newGroupId = res.data?.data?._id;

      // Send invitations to selected friends
      if (newGroupId && selectedFriendIds.size > 0) {
        const selectedFriends = (friends || []).filter((f: any) =>
          selectedFriendIds.has(f.id || f._id)
        );
        const inviteResults = await Promise.allSettled(
          selectedFriends.map((f: any) =>
            api.post(`/groups/${newGroupId}/members`, { email: f.email })
          )
        );

        const failedCount = inviteResults.filter((r) => r.status === 'rejected').length;
        const successCount = inviteResults.length - failedCount;

        queryClient.invalidateQueries({ queryKey: ['groups'] });

        if (failedCount > 0) {
          Alert.alert(
            'Group Created',
            `Group created! ${successCount} invitation(s) sent, ${failedCount} failed.`,
            [{ text: 'OK', onPress: () => router.replace(newGroupId ? `/(group)/${newGroupId}` : '/(tabs)/dashboard') }]
          );
        } else {
          Alert.alert('Group Created! 🎉', `${successCount} invitation(s) sent successfully.`, [
            { text: 'Open Group', onPress: () => router.replace(`/(group)/${newGroupId}`) },
          ]);
        }
      } else {
        queryClient.invalidateQueries({ queryKey: ['groups'] });
        Alert.alert('Group Created! 🎉', 'Your group is ready.', [
          {
            text: 'Open Group',
            onPress: () =>
              router.replace(newGroupId ? `/(group)/${newGroupId}` : '/(tabs)/dashboard'),
          },
        ]);
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.message || 'Failed to create group';
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const friendList: any[] = friends || [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Main Config Card */}
      <View style={styles.card}>
        <Text style={styles.label}>Group Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. EuroTrip Summer, Room Rent"
          placeholderTextColor={THEME.textMuted}
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Category</Text>
        <View style={styles.pickerRow}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.pickerButton, category === cat && styles.pickerButtonActive]}
              onPress={() => setCategory(cat as any)}
            >
              <Text style={styles.pickerIcon}>{CATEGORY_ICONS[cat]}</Text>
              <Text style={[styles.pickerText, category === cat && styles.pickerTextActive]}>
                {cat.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Base Currency</Text>
        <View style={styles.pickerRow}>
          {['INR', 'USD', 'EUR'].map((curr) => (
            <TouchableOpacity
              key={curr}
              style={[styles.pickerButton, baseCurrency === curr && styles.pickerButtonActive]}
              onPress={() => setBaseCurrency(curr)}
            >
              <Text style={[styles.pickerText, baseCurrency === curr && styles.pickerTextActive]}>
                {curr}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.simplifyRow}
          onPress={() => setSimplifyDebts(!simplifyDebts)}
        >
          <View style={[styles.checkbox, simplifyDebts && styles.checkboxChecked]}>
            {simplifyDebts && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.checkboxLabel}>Automatically simplify group debts</Text>
        </TouchableOpacity>
      </View>

      {/* Invite Friends Section */}
      <View style={styles.friendsCard}>
        <View style={styles.friendsHeader}>
          <Text style={styles.friendsTitle}>Invite Friends</Text>
          {selectedFriendIds.size > 0 && (
            <View style={styles.selectedBadge}>
              <Text style={styles.selectedBadgeText}>{selectedFriendIds.size} selected</Text>
            </View>
          )}
        </View>
        <Text style={styles.friendsSubtitle}>
          Select friends to invite — they'll receive a group invitation to accept.
        </Text>

        {friendsLoading ? (
          <ActivityIndicator color={THEME.accent} size="small" style={{ marginVertical: 16 }} />
        ) : friendList.length === 0 ? (
          <View style={styles.emptyFriends}>
            <Text style={styles.emptyFriendsText}>
              No friends yet. Add friends via the Friends tab to invite them quickly.
            </Text>
          </View>
        ) : (
          friendList.map((friend: any) => {
            const friendId = friend.id || friend._id;
            const isSelected = selectedFriendIds.has(friendId);
            const initials = (friend.name || friend.email || 'U').substring(0, 2).toUpperCase();

            return (
              <TouchableOpacity
                key={friendId}
                style={[styles.friendRow, isSelected && styles.friendRowSelected]}
                onPress={() => toggleFriend(friendId)}
                activeOpacity={0.7}
              >
                {/* Avatar */}
                <View style={[styles.friendAvatar, isSelected && styles.friendAvatarSelected]}>
                  <Text style={styles.friendAvatarText}>{initials}</Text>
                </View>

                {/* Info */}
                <View style={styles.friendInfo}>
                  <Text style={styles.friendName}>{friend.name || 'Unknown'}</Text>
                  <Text style={styles.friendEmail}>{friend.email}</Text>
                </View>

                {/* Checkbox */}
                <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
                  {isSelected && <Text style={styles.checkCircleTick}>✓</Text>}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      {/* Submit */}
      <TouchableOpacity
        style={[styles.submitButton, loading && { opacity: 0.7 }]}
        onPress={handleCreateGroup}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.submitButtonText}>
            {selectedFriendIds.size > 0
              ? `Create Group & Invite ${selectedFriendIds.size} Friend${selectedFriendIds.size > 1 ? 's' : ''}`
              : 'Create Group'}
          </Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: THEME.text,
    marginBottom: 16,
    textAlign: 'center',
    marginTop: 12,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    color: THEME.textMuted,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
  },
  pickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    marginHorizontal: -4,
  },
  pickerButton: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    margin: 4,
    alignItems: 'center',
  },
  pickerButtonActive: {
    backgroundColor: 'rgba(99,102,241,0.15)',
    borderColor: THEME.primary,
  },
  pickerIcon: {
    fontSize: 14,
    marginBottom: 2,
  },
  pickerText: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  pickerTextActive: {
    color: THEME.primary,
  },
  simplifyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    marginTop: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkboxChecked: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  checkmark: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  checkboxLabel: {
    color: THEME.text,
    fontSize: 14,
  },

  // Friends Invite Card
  friendsCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
    marginBottom: 16,
  },
  friendsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  friendsTitle: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  selectedBadge: {
    backgroundColor: 'rgba(99,102,241,0.15)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  selectedBadgeText: {
    color: THEME.primary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  friendsSubtitle: {
    color: THEME.textMuted,
    fontSize: 13,
    marginBottom: 14,
    lineHeight: 18,
  },
  emptyFriends: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyFriendsText: {
    color: THEME.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 6,
    backgroundColor: THEME.background,
  },
  friendRowSelected: {
    borderColor: THEME.primary,
    backgroundColor: 'rgba(99,102,241,0.07)',
  },
  friendAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  friendAvatarSelected: {
    backgroundColor: THEME.primary,
  },
  friendAvatarText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '600',
  },
  friendEmail: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkCircleSelected: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  checkCircleTick: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // Submit
  submitButton: {
    backgroundColor: THEME.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: THEME.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.3,
  },
});
