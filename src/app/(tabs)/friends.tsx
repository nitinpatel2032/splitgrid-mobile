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
  usePendingFriends,
  useSendFriendRequest,
  useRespondFriendRequest,
  useRemoveFriend,
} from '../../hooks/useFriends';
import { useAuthStore } from '../../store/authStore';
import { PageHeader } from '../../ui/PageHeader';
import { THEME, UI } from '../../ui/theme';

export default function FriendsScreen() {
  const [searchEmail, setSearchEmail] = useState('');
  const [friendSearch, setFriendSearch] = useState('');
  const router = useRouter();

  // Get active session user
  const currentUser = useAuthStore((state) => state.user);
  const currentUserId = currentUser?.id;

  // React Query endpoints
  const { data: friendsList, isLoading: friendsLoading, isRefetching: friendsRefreshing, refetch: refetchFriends } = useFriendsList();
  const { data: pendingRequests, isLoading: pendingLoading, isRefetching: pendingRefreshing, refetch: refetchPending } = usePendingFriends();

  const sendRequestMutation = useSendFriendRequest();
  const respondRequestMutation = useRespondFriendRequest();
  const removeFriendMutation = useRemoveFriend();

  useEffect(() => {
    refetchFriends();
    refetchPending();
  }, []);

  const handleAddFriend = () => {
    const email = searchEmail.trim();
    if (!email || !email.includes('@')) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    sendRequestMutation.mutate(email, {
      onSuccess: () => {
        setSearchEmail('');
        Alert.alert('Success', `Friend request sent to ${email}`);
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

  const handleRemoveFriend = (friendId: string, friendName: string) => {
    Alert.alert('Remove Friend', `Are you sure you want to remove ${friendName} from your friends?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          removeFriendMutation.mutate(friendId, {
            onSuccess: () => {
              Alert.alert('Success', 'Friend removed successfully');
              refetchFriends();
            },
            onError: (err: any) => {
              Alert.alert('Error', err.message || 'Failed to remove friend');
            },
          });
        },
      },
    ]);
  };

  const renderFriendItem = ({ item }: any) => {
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
            <Text style={styles.avatarText}>
              {item.name ? item.name.charAt(0).toUpperCase() : 'F'}
            </Text>
          </View>
          <View style={{ marginLeft: 12 }}>
            <Text style={styles.friendName}>{item.name}</Text>
            <Text style={styles.friendEmail}>{item.email}</Text>
          </View>
        </View>

        <View style={styles.friendRight}>
          {item.friendshipId === null ? (
            <View style={styles.groupBadge}>
              <Text style={styles.groupBadgeText}>Shared Group</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.removeBtn}
              onPress={() => handleRemoveFriend(item.id, item.name)}
            >
              <Text style={styles.removeText}>Remove</Text>
            </TouchableOpacity>
          )}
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
          placeholder="Enter friend's email address..."
          placeholderTextColor={THEME.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
          value={searchEmail}
          onChangeText={setSearchEmail}
        />
        <TouchableOpacity style={styles.addButton} onPress={handleAddFriend} disabled={sendRequestMutation.isPending}>
          {sendRequestMutation.isPending ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.addButtonText}>Add</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Pending Invitations Section */}
      {pendingRequests && pendingRequests.length > 0 && (
        <View style={styles.pendingSection}>
          <Text style={styles.sectionTitle}>Pending Invites ({pendingRequests.length})</Text>
          {pendingRequests.map((req: any) => (
            <View key={req.requestId} style={styles.pendingCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.pendingName}>{req.sender.name}</Text>
                <Text style={styles.pendingEmail}>{req.sender.email}</Text>
              </View>
              <View style={styles.pendingActions}>
                <TouchableOpacity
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
                </TouchableOpacity>
              </View>
            </View>
          ))}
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
          placeholder="Search by name or email..."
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
            (f.email || '').toLowerCase().includes(friendSearch.toLowerCase())
          )}
          keyExtractor={(item) => item.id}
          renderItem={renderFriendItem}
          scrollEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                {friendSearch ? 'No friends match your search.' : 'No friends added yet. Enter an email above to connect!'}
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
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 12,
  },
  pendingCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 0.5,
    borderBottomColor: THEME.border,
    paddingVertical: 10,
  },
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
  },
  actionBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 4,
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
  },
  friendEmail: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  friendRight: {
    alignItems: 'flex-end',
  },
  removeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 4,
  },
  removeText: {
    color: THEME.danger,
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
});
