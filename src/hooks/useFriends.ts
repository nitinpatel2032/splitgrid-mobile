import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';

export interface FriendListItem {
  id: string;
  friendshipId: string | null;
  name: string;
  email: string;
  username?: string;
  avatarUrl?: string;
  sharedGroupCount: number;
  unreadCount: number;
  /** Positive: friend owes current user. Negative: current user owes friend. */
  balancesByCurrency?: Record<string, number>;
}

export interface FriendSharedGroup {
  id: string;
  name: string;
  category: string;
  baseCurrency: string;
  memberCount: number;
  /** Positive: friend owes current user. Negative: current user owes friend. */
  balance: number;
}

export interface FriendProfile {
  friend: {
    id: string;
    name: string;
    email: string;
    username?: string;
    avatarUrl?: string;
    phone?: string;
    upiId?: string;
    isFriend: boolean;
  };
  sharedGroupCount: number;
  sharedGroups: FriendSharedGroup[];
}

export interface PendingFriendRequests {
  incoming: Array<{ requestId: string; sender: FriendSearchResult; createdAt: string }>;
  sent: Array<{ requestId: string; recipient: FriendSearchResult; createdAt: string }>;
}

// Fetch accepted friends list
export function useFriendsList() {
  return useQuery<FriendListItem[]>({
    queryKey: ['friends'],
    queryFn: async () => {
      const { data } = await api.get('/friends');
      return data.data; // List of active friends
    },
  });
}

export function useFriendProfile(friendId?: string) {
  return useQuery<FriendProfile>({
    queryKey: ['friend-profile', friendId],
    queryFn: async () => {
      const { data } = await api.get(`/friends/${friendId}/profile`);
      return data.data;
    },
    enabled: !!friendId,
  });
}

// Fetch pending friend requests
export function usePendingFriends() {
  return useQuery<PendingFriendRequests>({
    queryKey: ['friends-pending'],
    queryFn: async () => {
      const { data } = await api.get('/friends/pending');
      if (Array.isArray(data.data)) return { incoming: data.data, sent: [] };
      return data.data;
    },
  });
}

export function useCancelFriendRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string) => (await api.delete(`/friends/request/${requestId}`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends-pending'] });
      queryClient.invalidateQueries({ queryKey: ['friend-search'] });
    },
  });
}

export interface FriendSearchResult {
  id: string;
  name: string;
  username?: string;
  phoneHint?: string;
  avatarUrl?: string;
  relationshipStatus: 'none' | 'pending' | 'accepted' | 'blocked';
}

export function useFriendSearch(query: string) {
  return useQuery<FriendSearchResult[]>({
    queryKey: ['friend-search', query],
    queryFn: async () => {
      const { data } = await api.get('/friends/search', { params: { q: query } });
      return data.data;
    },
    enabled: query.trim().length >= 3,
    staleTime: 15_000,
  });
}

// Send friend request
export function useSendFriendRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (identifier: string) => {
      const { data } = await api.post('/friends/request', { identifier });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends-pending'] });
      queryClient.invalidateQueries({ queryKey: ['friend-search'] });
    },
  });
}

// Respond to friend request (accept/reject)
export function useRespondFriendRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ requestId, action }: { requestId: string; action: 'accept' | 'reject' | 'block' }) => {
      const { data } = await api.put(`/friends/request/${requestId}`, { action });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['friends-pending'] });
    },
  });
}

// Remove a friend
export function useRemoveFriend() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (friendId: string) => {
      const { data } = await api.delete(`/friends/${friendId}`);
      return data;
    },
    onSuccess: (_data, friendId) => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.removeQueries({ queryKey: ['friend-profile', friendId] });
    },
  });
}
