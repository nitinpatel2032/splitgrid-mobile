import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { readOfflineCache, writeOfflineCache } from '../../../services/offlineCache';

export interface ExpensePayload {
  groupId?: string;
  description: string;
  totalAmount: number;
  currency: string;
  category: string;
  payers: { userId: string; amountPaid: number }[];
  participants: { userId: string; splitDetail?: number; amountOwed?: number }[];
  splitMethod: 'equal' | 'exact' | 'percentage' | 'shares' | 'adjustment';
  notes?: string;
}

export function useCreateExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: ExpensePayload) => {
      const { data } = await api.post('/expenses', payload);
      return data.data;
    },
    onSuccess: (data) => {
      // Invalidate queries so dashboards, lists, and balances refresh automatically
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      if (data.groupId) {
        queryClient.invalidateQueries({ queryKey: ['group', data.groupId] });
        queryClient.invalidateQueries({ queryKey: ['group-balances', data.groupId] });
      }
    },
  });
}

export function useExpenseDetails(expenseId: string) {
  return useQuery({
    queryKey: ['expense', expenseId],
    queryFn: async () => {
      const { data } = await api.get(`/expenses/${expenseId}`);
      return data.data;
    },
    enabled: !!expenseId,
  });
}

export function useDeleteExpense(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expenseId: string) => {
      const { data } = await api.delete(`/expenses/${expenseId}`);
      return data.data;
    },
    onMutate: async (expenseId) => {
      const key = ['group', groupId];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<any>(key);
      queryClient.setQueryData<any>(key, (current: any) => current ? {
        ...current,
        expenses: (current.expenses || []).filter((expense: any) => String(expense.id) !== String(expenseId)),
      } : current);
      return { previous, key };
    },
    onError: (_error, _expenseId, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useRestoreExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expenseId: string) => {
      const { data } = await api.post(`/expenses/${expenseId}/restore`);
      return data.data;
    },
    onMutate: async (expenseId) => {
      await queryClient.cancelQueries({ queryKey: ['notifications'] });
      const previousNotifications = queryClient.getQueryData<any[]>(['notifications']);

      queryClient.setQueryData<any[]>(['notifications'], (current = []) =>
        current.map((notification) => {
          const activity = notification.activityId;
          if (activity?.entityModel !== 'Expense' || activity.entityId !== expenseId) {
            return notification;
          }
          return {
            ...notification,
            activityId: { ...activity, canRestore: false, isRestored: true },
          };
        })
      );

      return { previousNotifications };
    },
    onError: (_error, _expenseId, context) => {
      if (context?.previousNotifications) {
        queryClient.setQueryData(['notifications'], context.previousNotifications);
      }
    },
    onSettled: (_data, _error, expenseId) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['expense', expenseId] });
      queryClient.invalidateQueries({ queryKey: ['group'] });
      queryClient.invalidateQueries({ queryKey: ['group-balances'] });
      queryClient.invalidateQueries({ queryKey: ['group-details'] });
    },
  });
}

export function useRecurringExpenses(enabled = true) {
  return useQuery({
    queryKey: ['recurring-expenses'],
    queryFn: async () => {
      const { data } = await api.get('/expenses/recurring/list');
      return data.data;
    },
    enabled,
  });
}

export function useUpdateRecurringExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isPaused }: { id: string; isPaused: boolean }) => {
      const { data } = await api.patch(`/expenses/recurring/${id}`, { isPaused });
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['recurring-expenses'] }),
  });
}

export function useDeleteRecurringExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.delete(`/expenses/recurring/${id}`);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['recurring-expenses'] }),
  });
}
