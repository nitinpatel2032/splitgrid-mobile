import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';

// Fetch accepted friends list
export function useFriendsList() {
  return useQuery({
    queryKey: ['friends'],
    queryFn: async () => {
      const { data } = await api.get('/friends');
      return data.data; // List of active friends
    },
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    },
  });
}
