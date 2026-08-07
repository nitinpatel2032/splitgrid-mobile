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
} from '../../../hooks/useFriends';
import { useAuthStore } from '../../../store/authStore';
import { PageHeader } from '../../../ui/PageHeader';
import { UI } from '../../../ui/theme';
import { currencySymbol } from '../../../utils/currency';
import { createStyles } from './friends.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function FriendsScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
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
            <Text style={[styles.friendEmail, { color: balanceEntries.some(([, amount]) => amount !== 0) ? theme.accent : theme.textMuted }]} numberOfLines={1}>{balanceText}</Text>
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
          tintColor={theme.accent}
          colors={[theme.accent]}
          progressBackgroundColor={theme.card}
        />
      }
    >
      <PageHeader title="Friends" subtitle="People you split and settle with" style={{ marginHorizontal: -16 }} />

      {/* Add Friend Input Card */}
      <View style={styles.searchCard}>
        <TextInput
          style={styles.input}
          placeholder="Search username or mobile number"
          placeholderTextColor={theme.textMuted}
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
        <Text style={{ color: theme.textMuted, marginRight: 8 }}>🔍</Text>
        <TextInput
          style={styles.friendSearchInput}
          placeholder="Search by name or username..."
          placeholderTextColor={theme.textMuted}
          value={friendSearch}
          onChangeText={setFriendSearch}
        />
        {friendSearch.length > 0 && (
          <TouchableOpacity onPress={() => setFriendSearch('')}>
            <Text style={{ color: theme.textMuted, paddingLeft: 8, fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {friendsLoading ? (
        <ActivityIndicator size="small" color={theme.accent} style={{ marginVertical: 20 }} />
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
