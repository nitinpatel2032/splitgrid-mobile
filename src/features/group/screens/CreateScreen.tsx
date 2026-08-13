import React, { useEffect, useState } from 'react';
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

import { currencyLabel, SUPPORTED_CURRENCIES } from '../../../utils/currency';
import { createStyles } from './create.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { getRecentGroupFriendIds, rememberGroupFriends } from '../../../services/recentFriends';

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
  const [friendSearch, setFriendSearch] = useState('');
  const [recentFriendIds, setRecentFriendIds] = useState<string[]>([]);
  const [guestName, setGuestName] = useState('');
  const [guestMembers, setGuestMembers] = useState<string[]>([]);
  const [showTemporaryMembers, setShowTemporaryMembers] = useState(false);

  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: friends, isLoading: friendsLoading } = useFriendsList();
  const canSubmit = name.trim().length > 0 && !loading;

  useEffect(() => {
    void getRecentGroupFriendIds().then(setRecentFriendIds);
  }, []);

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

  const addGuest = () => {
    const trimmed = guestName.trim();
    if (!trimmed) return;
    if (guestMembers.some((item) => item.toLocaleLowerCase() === trimmed.toLocaleLowerCase())) {
      Alert.alert('Guest already added', 'Use a different name for each temporary member.');
      return;
    }
    setGuestMembers((current) => [...current, trimmed]);
    setGuestName('');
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
        guestMembers,
      });

      const newGroupId = res.data?.data?._id;

      // Send invitations to selected friends
      if (newGroupId && selectedFriendIds.size > 0) {
        const selectedFriends = (friends || []).filter((f: any) =>
          selectedFriendIds.has(f.id || f._id)
        );
        await rememberGroupFriends(selectedFriends.map((friend: any) => String(friend.id || friend._id)));
        const inviteResults = await Promise.allSettled(
          selectedFriends.map((f: any) =>
            api.post(`/groups/${newGroupId}/members`, { email: f.email })
          )
        );

        const failedCount = inviteResults.filter((r) => r.status === 'rejected').length;
        const successCount = inviteResults.length - failedCount;

        queryClient.invalidateQueries({ queryKey: ['groups'] });

        if (failedCount > 0) {
          Alert.alert('Some invitations failed', `${successCount} sent, ${failedCount} failed.`, [
            { text: 'OK', onPress: () => router.replace(newGroupId ? `/(group)/${newGroupId}` : '/(tabs)/dashboard') },
          ]);
        } else {
          router.replace(newGroupId ? `/(group)/${newGroupId}` : '/(tabs)/dashboard');
        }
      } else {
        queryClient.invalidateQueries({ queryKey: ['groups'] });
        router.replace(newGroupId ? `/(group)/${newGroupId}` : '/(tabs)/dashboard');
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.message || 'Failed to create group';
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const friendList: any[] = friends || [];
  const normalizedFriendSearch = friendSearch.trim().toLocaleLowerCase();
  const matchingFriends = normalizedFriendSearch
    ? friendList.filter((friend: any) =>
        [friend.name, friend.email, friend.username]
          .filter(Boolean)
          .some((value) => String(value).toLocaleLowerCase().includes(normalizedFriendSearch)),
      )
    : friendList;
  const recentRank = new Map(recentFriendIds.map((id, index) => [id, index]));
  const filteredFriends = [...matchingFriends].sort((left: any, right: any) => {
    const leftId = String(left.id || left._id);
    const rightId = String(right.id || right._id);
    const selectedDifference = Number(selectedFriendIds.has(rightId)) - Number(selectedFriendIds.has(leftId));
    if (selectedDifference) return selectedDifference;
    return (recentRank.get(leftId) ?? 999) - (recentRank.get(rightId) ?? 999);
  });
  const visibleFriendIds = filteredFriends.map((friend: any) => String(friend.id || friend._id));
  const allVisibleSelected = visibleFriendIds.length > 0 && visibleFriendIds.every((id) => selectedFriendIds.has(id));
  const toggleAllVisible = () => setSelectedFriendIds((current) => {
    const next = new Set(current);
    visibleFriendIds.forEach((id) => allVisibleSelected ? next.delete(id) : next.add(id));
    return next;
  });

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}>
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
                {currencyLabel(curr)}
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

      {false && showTemporaryMembers ? <View style={styles.friendsCard}>
        <View style={styles.friendsHeader}>
          <Text style={styles.friendsTitle}>Temporary members</Text>
          {guestMembers.length > 0 ? (
            <View style={styles.selectedBadge}>
              <Text style={styles.selectedBadgeText}>{guestMembers.length} added</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.friendsSubtitle}>
          Add people who do not have a SplitGrid account. They can pay and join splits, but cannot sign in.
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TextInput
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
            placeholder="Temporary member name"
            placeholderTextColor={theme.textMuted}
            value={guestName}
            onChangeText={setGuestName}
            onSubmitEditing={addGuest}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[styles.pickerButton, styles.pickerButtonActive, { minHeight: 48, justifyContent: 'center' }]}
            disabled={!guestName.trim()}
            onPress={addGuest}
          >
            <Text style={styles.pickerTextActive}>Add</Text>
          </TouchableOpacity>
        </View>
        {guestMembers.length > 0 ? (
          <View style={[styles.pickerRow, { marginTop: 12, marginBottom: 0 }]}>
            {guestMembers.map((guest) => (
              <TouchableOpacity
                key={guest}
                style={[styles.pickerButton, styles.pickerButtonActive]}
                onPress={() => setGuestMembers((current) => current.filter((item) => item !== guest))}
              >
                <Text style={styles.pickerTextActive}>{guest} ×</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </View> : null}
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
        <TouchableOpacity style={styles.temporaryMemberLink} onPress={() => setShowTemporaryMembers((value) => !value)} accessibilityRole="button">
          <Text style={styles.temporaryMemberLinkText}>{showTemporaryMembers ? 'Hide temporary member form' : 'Add someone without an account'}{guestMembers.length ? ` (${guestMembers.length})` : ''}</Text>
        </TouchableOpacity>
        {showTemporaryMembers ? <View style={styles.temporaryMemberPanel}>
          <Text style={styles.friendsSubtitle}>Add people without a SplitGrid account. They can participate in expenses but cannot sign in.</Text>
          <View style={styles.temporaryMemberRow}>
            <TextInput style={[styles.input, styles.temporaryMemberInput]} placeholder="Member name" placeholderTextColor={theme.textMuted} value={guestName} onChangeText={setGuestName} onSubmitEditing={addGuest} returnKeyType="done" />
            <TouchableOpacity style={[styles.pickerButton, styles.pickerButtonActive, styles.temporaryMemberButton]} disabled={!guestName.trim()} onPress={addGuest}><Text style={styles.pickerTextActive}>Add</Text></TouchableOpacity>
          </View>
          {guestMembers.length ? <View style={[styles.pickerRow, { marginTop: 12, marginBottom: 0 }]}>{guestMembers.map((guest) => <TouchableOpacity key={guest} style={[styles.pickerButton, styles.pickerButtonActive]} onPress={() => setGuestMembers((current) => current.filter((item) => item !== guest))}><Text style={styles.pickerTextActive}>{guest} ×</Text></TouchableOpacity>)}</View> : null}
        </View> : null}

        {!friendsLoading && friendList.length > 0 ? (
          <View style={styles.friendSearchBox}>
            <Text style={styles.friendSearchIcon}>⌕</Text>
            <TextInput
              style={styles.friendSearchInput}
              value={friendSearch}
              onChangeText={setFriendSearch}
              placeholder="Search by name, email, or username"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {friendSearch.length > 0 ? (
              <TouchableOpacity onPress={() => setFriendSearch('')} accessibilityLabel="Clear friend search">
                <Text style={styles.friendSearchClear}>×</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {!friendsLoading && filteredFriends.length > 0 ? (
          <View style={styles.friendSelectionTools}>
            <Text style={styles.friendSelectionSummary}>
              {normalizedFriendSearch ? `${filteredFriends.length} result${filteredFriends.length === 1 ? '' : 's'}` : 'Selected and recent friends appear first'}
            </Text>
            <TouchableOpacity onPress={toggleAllVisible} accessibilityRole="button">
              <Text style={styles.friendSelectionAction}>{allVisibleSelected ? 'Clear visible' : 'Select visible'}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {friendsLoading ? (
          <ActivityIndicator color={theme.accent} size="small" style={{ marginVertical: 16 }} />
        ) : friendList.length === 0 ? (
          <View style={styles.emptyFriends}>
            <Text style={styles.emptyFriendsText}>No friends yet. Add friends via the Friends tab to invite them quickly.</Text>
          </View>
        ) : filteredFriends.length === 0 ? (
          <View style={styles.emptyFriends}>
            <Text style={styles.emptyFriendsText}>No friends match “{friendSearch.trim()}”.</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.friendListViewport}
            contentContainerStyle={styles.friendListContent}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={filteredFriends.length > 5}
          >
            {filteredFriends.map((friend: any) => {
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
                  <View style={[styles.friendAvatar, isSelected && styles.friendAvatarSelected]}>
                    <Text style={styles.friendAvatarText}>{initials}</Text>
                  </View>
                  <View style={styles.friendInfo}>
                    <Text style={styles.friendName}>{friend.name || 'Unknown'}</Text>
                    <Text style={styles.friendEmail} numberOfLines={1}>{friend.email || friend.username}</Text>
                  </View>
                  <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
                    {isSelected && <Text style={styles.checkCircleTick}>✓</Text>}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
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
