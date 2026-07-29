import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';

export interface FriendListItem {
  id: string;
  friendshipId: string | null;
  name: string;
  email: string;
  avatarUrl?: string;
  sharedGroupCount: number;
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
    avatarUrl?: string;
    phone?: string;
    isFriend: boolean;
  };
  sharedGroupCount: number;
  sharedGroups: FriendSharedGroup[];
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
  return useQuery({
    queryKey: ['friends-pending'],
    queryFn: async () => {
      const { data } = await api.get('/friends/pending');
      return data.data; // List of pending friend requests
    },
  });
}

// Send friend request
export function useSendFriendRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (email: string) => {
      const { data } = await api.post('/friends/request', { email });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends-pending'] });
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
