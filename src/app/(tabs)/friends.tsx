import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  useFriendsList,
  useFriendSearch,
  usePendingFriends,
  useSendFriendRequest,
  useRespondFriendRequest,
  useCancelFriendRequest,
} from '../../hooks/useFriends';
import { useAuthStore } from '../../store/authStore';
import { PageHeader } from '../../ui/PageHeader';
import { THEME, UI } from '../../ui/theme';
import { currencySymbol } from '../../utils/currency';

export default function FriendsScreen() {
  const [friendIdentifier, setFriendIdentifier] = useState('');
  const [friendSearch, setFriendSearch] = useState('');
  const [requestTab, setRequestTab] = useState<'incoming' | 'sent'>('incoming');
  const router = useRouter();

  // Get active session user
  const currentUser = useAuthStore((state) => state.user);
  const currentUserId = currentUser?.id;

  // React Query endpoints
  const { data: friendsList, isLoading: friendsLoading, isRefetching: friendsRefreshing, refetch: refetchFriends } = useFriendsList();
  const { data: pendingRequests, isLoading: pendingLoading, isRefetching: pendingRefreshing, refetch: refetchPending } = usePendingFriends();
  const { data: searchResults = [], isFetching: searchingUsers } = useFriendSearch(friendIdentifier.trim());

  const sendRequestMutation = useSendFriendRequest();
  const respondRequestMutation = useRespondFriendRequest();
  const cancelRequestMutation = useCancelFriendRequest();
  const incomingRequests = pendingRequests?.incoming || [];
  const sentRequests = pendingRequests?.sent || [];

  useEffect(() => {
    refetchFriends();
    refetchPending();
  }, []);

  useEffect(() => {
    if (!incomingRequests.length && sentRequests.length) setRequestTab('sent');
  }, [incomingRequests.length, sentRequests.length]);

  const handleAddFriend = (identifier = friendIdentifier.trim()) => {
    if (identifier.length < 3) {
      Alert.alert('Search friends', 'Enter a username or mobile number.');
      return;
    }

    sendRequestMutation.mutate(identifier, {
      onSuccess: () => {
        setFriendIdentifier('');
        Alert.alert('Request sent', `Friend request sent to ${identifier}`);
        refetchPending();
      },
      onError: (err: any) => {
        Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to send invite');
      },
    });
  };

  const handleRespondRequest = (requestId: string, action: 'accept' | 'reject') => {
    respondRequestMutation.mutate(
      { requestId, action },
      {
        onSuccess: () => {
          Alert.alert('Success', `Request ${action}ed successfully!`);
          refetchFriends();
          refetchPending();
        },
        onError: (err: any) => {
          Alert.alert('Error', err.message || 'Failed to respond to request');
        },
      }
    );
  };

  const renderFriendItem = ({ item }: any) => {
    const nameParts = (item.name || '').trim().split(/\s+/).filter(Boolean);
    const initials = nameParts.length > 1
      ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
      : (nameParts[0]?.[0] || 'F').toUpperCase();
    const openChat = () => router.push({
      pathname: '/(friend)/chat',
      params: { id: item.id || item._id, name: item.name, email: item.email },
    });
    const balanceEntries = Object.entries(item.balancesByCurrency || {}) as Array<[string, number]>;
    const balanceText = balanceEntries.length
      ? balanceEntries.map(([currency, amount]) => `${amount > 0 ? 'Owes you' : amount < 0 ? 'You owe' : 'Settled'} ${currencySymbol(currency)}${(Math.abs(amount) / 100).toFixed(2)}`).join(' · ')
      : 'Settled up';

    return (
      <TouchableOpacity
        style={styles.friendCard}
        activeOpacity={0.75}
        onPress={() =>
          router.push({
            pathname: '/(friend)/[id]',
            params: {
              id: item.id || item._id,
              name: item.name,
              email: item.email,
              source: item.friendshipId === null ? 'group' : 'friend',
            },
          })
        }
      >
        <View style={styles.friendLeft}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.friendInfo}>
            <Text style={styles.friendName} numberOfLines={1}>{item.name}</Text>
            <Text style={[styles.friendEmail, { color: balanceEntries.some(([, amount]) => amount !== 0) ? THEME.accent : THEME.textMuted }]} numberOfLines={1}>{balanceText}</Text>
            <Text style={styles.sharedCount}>
              {item.sharedGroupCount || 0} shared {(item.sharedGroupCount || 0) === 1 ? 'group' : 'groups'}
            </Text>
          </View>
        </View>

        <View style={styles.friendRight}>
          {(item.unreadCount || 0) > 0 && (
            <TouchableOpacity
              style={styles.unreadBadge}
              onPress={(event) => {
                event.stopPropagation();
                openChat();
              }}
            >
              <Text style={styles.unreadBell}>🔔</Text>
              <Text style={styles.unreadCount}>{item.unreadCount > 99 ? '99+' : item.unreadCount}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Chat with ${item.name}`}
            style={styles.chatBtn}
            onPress={(event) => {
              event.stopPropagation();
              openChat();
            }}
          >
            <Text style={styles.chatBtnText}>Chat</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const isRefreshing = friendsRefreshing || pendingRefreshing;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 30 }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            refetchFriends();
            refetchPending();
          }}
          tintColor={THEME.accent}
          colors={[THEME.accent]}
          progressBackgroundColor={THEME.card}
        />
      }
    >
      <PageHeader title="Friends" subtitle="People you split and settle with" style={{ marginHorizontal: -16 }} />

      {/* Add Friend Input Card */}
      <View style={styles.searchCard}>
        <TextInput
          style={styles.input}
          placeholder="Search username or mobile number"
          placeholderTextColor={THEME.textMuted}
          autoCapitalize="none"
          value={friendIdentifier}
          onChangeText={setFriendIdentifier}
        />
        <TouchableOpacity style={styles.addButton} onPress={() => handleAddFriend()} disabled={sendRequestMutation.isPending || searchingUsers}>
          {sendRequestMutation.isPending || searchingUsers ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.addButtonText}>Add</Text>
          )}
        </TouchableOpacity>
      </View>

      {friendIdentifier.trim().length >= 3 && searchResults.length > 0 && (
        <View style={styles.searchResults}>
          {searchResults.map((result) => (
            <View key={result.id} style={styles.searchResultRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.pendingName}>{result.name}</Text>
                <Text style={styles.pendingEmail}>
                  {result.username ? `@${result.username}` : result.phoneHint || 'SplitGrid user'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.actionBtn, styles.acceptBtn, result.relationshipStatus !== 'none' && styles.disabledButton]}
                disabled={result.relationshipStatus !== 'none' || sendRequestMutation.isPending}
                onPress={() => handleAddFriend(result.username || friendIdentifier.trim())}
              >
                <Text style={styles.acceptBtnText}>
                  {result.relationshipStatus === 'accepted'
                    ? 'Friends'
                    : result.relationshipStatus === 'pending'
                      ? 'Pending'
                      : 'Add'}
                </Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Pending Invitations Section */}
      {(incomingRequests.length > 0 || sentRequests.length > 0) && (
        <View style={styles.pendingSection}>
          <Text style={styles.sectionTitle}>Friend Requests</Text>
          <View style={styles.requestTabs}>
            <TouchableOpacity style={[styles.requestTab, requestTab === 'incoming' && styles.requestTabActive]} onPress={() => setRequestTab('incoming')}><Text style={[styles.requestTabText, requestTab === 'incoming' && styles.requestTabTextActive]}>Incoming ({incomingRequests.length})</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.requestTab, requestTab === 'sent' && styles.requestTabActive]} onPress={() => setRequestTab('sent')}><Text style={[styles.requestTabText, requestTab === 'sent' && styles.requestTabTextActive]}>Sent ({sentRequests.length})</Text></TouchableOpacity>
          </View>
          {(requestTab === 'incoming' ? incomingRequests : sentRequests).map((req: any) => {
            const person = req.sender || req.recipient;
            const parts = String(person.name || '').trim().split(/\s+/).filter(Boolean);
            const initials = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase() : (parts[0]?.[0] || 'U').toUpperCase();
            return <View key={req.requestId} style={styles.pendingCard}>
              <View style={styles.requestAvatar}><Text style={styles.requestAvatarText}>{initials}</Text></View>
              <View style={styles.requestInfo}>
                <Text style={styles.pendingName}>{person.name}</Text>
                <Text style={styles.pendingEmail}>{person.username ? `@${person.username}` : person.phoneHint || 'SplitGrid user'}</Text>
                <Text style={styles.requestStatus}>{requestTab === 'incoming' ? 'Wants to connect with you' : 'Waiting for response'}</Text>
              </View>
              <View style={styles.pendingActions}>
                {requestTab === 'incoming' ? <><TouchableOpacity
                  style={[styles.actionBtn, styles.acceptBtn]}
                  onPress={() => handleRespondRequest(req.requestId, 'accept')}
                >
                  <Text style={styles.acceptBtnText}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.rejectBtn]}
                  onPress={() => handleRespondRequest(req.requestId, 'reject')}
                >
                  <Text style={styles.rejectBtnText}>Decline</Text>
                </TouchableOpacity></> : <TouchableOpacity style={[styles.actionBtn, styles.rejectBtn]} disabled={cancelRequestMutation.isPending} onPress={() => cancelRequestMutation.mutate(req.requestId, { onError: (err: any) => Alert.alert('Error', err.response?.data?.error || 'Failed to cancel request') })}><Text style={styles.rejectBtnText}>Cancel</Text></TouchableOpacity>}
              </View>
            </View>;
          })}
        </View>
      )}

      {/* Active Friends Title + Search */}
      <View style={styles.friendsHeaderRow}>
        <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
          Friends {friendsList ? `(${friendsList.length})` : ''}
        </Text>
      </View>

      {/* Friend search bar */}
      <View style={styles.friendSearchBar}>
        <Text style={{ color: THEME.textMuted, marginRight: 8 }}>🔍</Text>
        <TextInput
          style={styles.friendSearchInput}
          placeholder="Search by name or username..."
          placeholderTextColor={THEME.textMuted}
          value={friendSearch}
          onChangeText={setFriendSearch}
        />
        {friendSearch.length > 0 && (
          <TouchableOpacity onPress={() => setFriendSearch('')}>
            <Text style={{ color: THEME.textMuted, paddingLeft: 8, fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {friendsLoading ? (
        <ActivityIndicator size="small" color={THEME.accent} style={{ marginVertical: 20 }} />
      ) : (
        <FlatList
          data={(friendsList || []).filter((f: any) =>
            !friendSearch.trim() ||
            (f.name || '').toLowerCase().includes(friendSearch.toLowerCase()) ||
            (f.username || '').toLowerCase().includes(friendSearch.toLowerCase())
          )}
          keyExtractor={(item) => item.id}
          renderItem={renderFriendItem}
          scrollEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                {friendSearch ? 'No friends match your search.' : 'No friends yet. Search by username or mobile number above.'}
              </Text>
            </View>
          }
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
    paddingHorizontal: 16,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: THEME.text,
    marginBottom: 16,
  },
  friendsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
  },
  friendSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  friendSearchInput: {
    flex: 1,
    color: THEME.text,
    fontSize: 14,
    paddingVertical: 2,
  },
  searchCard: {
    flexDirection: 'row',
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 8,
    alignItems: 'center',
    marginTop: UI.sectionGap,
    marginBottom: 20,
  },
  input: {
    flex: 1,
    color: THEME.text,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  addButton: {
    backgroundColor: THEME.primary,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    minWidth: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  sectionTitle: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pendingSection: {
    marginBottom: 20,
    backgroundColor: THEME.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
  },
  pendingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 10,
    backgroundColor: THEME.background,
  },
  requestAvatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: 'rgba(99,102,241,.2)', borderWidth: 1, borderColor: THEME.primary },
  requestAvatarText: { color: THEME.text, fontSize: 12, fontWeight: '900' },
  requestInfo: { flex: 1, minWidth: 0 },
  requestStatus: { color: THEME.accent, fontSize: 9, fontWeight: '700', marginTop: 3 },
  pendingName: {
    color: THEME.text,
    fontWeight: 'bold',
    fontSize: 14,
  },
  pendingEmail: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  pendingActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 9,
    marginLeft: 6,
  },
  acceptBtn: {
    backgroundColor: THEME.accent,
  },
  acceptBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  rejectBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: THEME.danger,
  },
  rejectBtnText: {
    color: THEME.danger,
    fontSize: 12,
    fontWeight: 'bold',
  },
  friendCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 12,
    marginBottom: 10,
  },
  friendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  searchResults: {
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    marginTop: -12,
    marginBottom: 20,
    overflow: 'hidden',
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  friendInfo: {
    flex: 1,
    marginLeft: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  friendName: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  friendEmail: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  sharedCount: {
    color: THEME.accent,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  friendRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  unreadBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderRadius: 12,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  unreadBell: { fontSize: 11, marginRight: 3 },
  unreadCount: { color: THEME.danger, fontSize: 11, fontWeight: '800' },
  disabledButton: { opacity: 0.5 },
  chatBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: THEME.primary,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    borderRadius: 6,
  },
  chatBtnText: {
    color: THEME.primary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  emptyState: {
    padding: 30,
    alignItems: 'center',
  },
  emptyStateText: {
    color: THEME.textMuted,
    textAlign: 'center',
    fontSize: 13,
  },
  groupBadge: {
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
    borderColor: THEME.accent,
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  groupBadgeText: {
    color: THEME.accent,
    fontSize: 10,
    fontWeight: 'bold',
  },
  requestTabs: { flexDirection: 'row', gap: 7, marginTop: 12, marginBottom: 4, padding: 3, borderRadius: 11, backgroundColor: THEME.background },
  requestTab: { flex: 1, alignItems: 'center', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: 'transparent' },
  requestTabActive: { borderColor: THEME.accent, backgroundColor: 'rgba(20, 184, 166, 0.12)' },
  requestTabText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  requestTabTextActive: { color: THEME.accent },
});
