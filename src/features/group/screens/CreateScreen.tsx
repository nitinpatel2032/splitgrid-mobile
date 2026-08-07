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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { useQueryClient } from '@tanstack/react-query';
import { useFriendsList } from '../../../hooks/useFriends';

import { SUPPORTED_CURRENCIES } from '../../../utils/currency';
import { createStyles } from './create.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

const CATEGORIES = ['trip', 'home', 'couple', 'event', 'office', 'personal', 'family', 'friends', 'other'] as const;
const CATEGORY_ICONS: Record<string, string> = {
  trip: '✈️',
  home: '🏠',
  couple: '💑',
  event: '🎉',
  office: '💼',
  other: '📦',
};
Object.assign(CATEGORY_ICONS, { personal: '👤', family: '👪', friends: '🤝', project: '📋' });

export default function CreateGroupScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('trip');
  const [baseCurrency, setBaseCurrency] = useState('INR');
  const [simplifyDebts, setSimplifyDebts] = useState(true);
  const [loading, setLoading] = useState(false);
  const [selectedFriendIds, setSelectedFriendIds] = useState<Set<string>>(new Set());

  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: friends, isLoading: friendsLoading } = useFriendsList();
  const canSubmit = name.trim().length > 0 && !loading;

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
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

      {/* Main Config Card */}
      <View style={styles.card}>
        <Text style={styles.label}>Group Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. EuroTrip Summer, Room Rent"
          placeholderTextColor={theme.textMuted}
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Category</Text>
        <View style={styles.pickerRow}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.pickerButton, category === cat && styles.pickerButtonActive]}
              onPress={() => setCategory(cat)}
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
          {SUPPORTED_CURRENCIES.map((curr) => (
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
          <ActivityIndicator color={theme.accent} size="small" style={{ marginVertical: 16 }} />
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
        style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
        onPress={handleCreateGroup}
        disabled={!canSubmit}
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
    </KeyboardAvoidingView>
  );
}
