import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { readOfflineCache, writeOfflineCache } from '../../../services/offlineCache';

export function useExpenseComments(expenseId: string) {
  return useQuery({
    queryKey: ['comments', expenseId],
    queryFn: async () => {
      const { data } = await api.get(`/expenses/${expenseId}/comments`);
      return data.data;
    },
    enabled: !!expenseId,
  });
}

export function usePostComment(expenseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (content: string) => {
      const { data } = await api.post(`/expenses/${expenseId}/comments`, { text: content });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', expenseId] });
    },
  });
}

export function useDeleteComment(expenseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (commentId: string) => {
      const { data } = await api.delete(`/expenses/${expenseId}/comments/${commentId}`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', expenseId] });
    },
  });
}

export function useEditComment(expenseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ commentId, text }: { commentId: string; text: string }) => {
      const { data } = await api.put(`/expenses/${expenseId}/comments/${commentId}`, { text });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', expenseId] });
    },
  });
}

export function useReactToComment(expenseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ commentId, emoji }: { commentId: string; emoji: string }) => {
      const { data } = await api.post(`/expenses/${expenseId}/comments/${commentId}/reactions`, { emoji });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', expenseId] });
    },
  });
}
