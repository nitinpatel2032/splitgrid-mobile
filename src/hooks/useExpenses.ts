import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { readOfflineCache, writeOfflineCache } from '../services/offlineCache';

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

// Hook to fetch Group Details
export function useGroupDetails(groupId: string) {
  return useQuery({
    queryKey: ['group', groupId],
    queryFn: async () => {
      try {
        const { data } = await api.get(`/groups/${groupId}`, { timeout: 15000 });
        await writeOfflineCache(`group-${groupId}`, data.data);
        return data.data;
      } catch (error: any) {
        if (!error.response) {
          const cached = await readOfflineCache<any>(`group-${groupId}`);
          if (cached) return cached;
        }
        throw error;
      }
    },
    enabled: !!groupId,
    retry: 1,
    refetchOnMount: 'always',
    refetchOnReconnect: true,
  });
}

// Hook to fetch Group Balances
export function useGroupBalances(groupId: string) {
  return useQuery({
    queryKey: ['group-balances', groupId],
    queryFn: async () => {
      const { data } = await api.get(`/groups/${groupId}/balances`);
      return data.data;
    },
    enabled: !!groupId,
  });
}

// Mutation to create a new expense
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

// Hook to fetch individual expense details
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

// Hook to fetch comments for a specific expense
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

// Hook to post a comment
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

// Hook to delete a comment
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

// Hook to edit a comment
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

// Hook to toggle an emoji reaction on a comment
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

// Hook to add a member to a group
export function useAddGroupMember(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (email: string) => {
      const { data } = await api.post(`/groups/${groupId}/members`, { email });
      return data.data;
    },
    onSuccess: () => {
      // Invalidate group details to refresh members lists
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-details', groupId] });
    },
  });
}

// Hook to delete an expense
export function useDeleteExpense(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expenseId: string) => {
      const { data } = await api.delete(`/expenses/${expenseId}`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-details', groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

// Restore a deleted expense and update the Activity feed immediately.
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

// Hook to fetch notifications/activity feed
export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await api.get('/notifications');
      return data.data;
    },
  });
}

// Hook to mark notifications as read
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await api.put('/notifications/read-all');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

// Hook to fetch user's group invitations
export function useGroupInvitations() {
  return useQuery({
    queryKey: ['group-invitations'],
    queryFn: async () => {
      const { data } = await api.get('/groups/invitations');
      return data.data; // List of pending group invitations
    },
  });
}

// Hook to respond to a group invitation
export function useRespondGroupInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ membershipId, action }: { membershipId: string; action: 'accept' | 'reject' }) => {
      const { data } = await api.put(`/groups/invitations/${membershipId}/respond`, { action });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group-invitations'] });
    },
  });
}

// Hook to update group settings (admin only)
export function useUpdateGroupSettings(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: {
      simplifyDebts?: boolean;
      name?: string;
      monthlyBudget?: number;
      defaultSplit?: null | {
        method: 'equal' | 'percentage' | 'shares';
        participants: Array<{ userId: string; value?: number }>;
      };
    }) => {
      const { data } = await api.patch(`/groups/${groupId}/settings`, settings);
      return data.data;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['group', groupId], (current: any) => ({
        ...(current || {}),
        ...updated,
      }));
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

// Hook to leave a group
export function useLeaveGroup(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await api.delete(`/groups/${groupId}/members/me`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

// Hook to delete a group (admin only)
export function useDeleteGroup(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await api.delete(`/groups/${groupId}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useSetGroupClosed(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (closed: boolean) => {
      const { data } = await api.post(`/groups/${groupId}/${closed ? 'close' : 'reopen'}`);
      return data.data;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['group', groupId], (current: any) => ({ ...(current || {}), ...updated }));
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useUpdateGroupMemberRole(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: 'admin' | 'member' | 'viewer' }) => {
      const { data } = await api.patch(`/groups/${groupId}/members/${memberId}/role`, { role });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export interface ExpenseTemplatePayload {
  name: string;
  description: string;
  category: string;
  currency: string;
  splitMethod: 'equal' | 'percentage' | 'shares';
  payerId?: string;
  participants: Array<{ userId: string; value?: number }>;
}

export function useCreateExpenseTemplate(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ExpenseTemplatePayload) => {
      const { data } = await api.post(`/groups/${groupId}/templates`, payload);
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group', groupId] }),
  });
}

export function useDeleteExpenseTemplate(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (templateId: string) => {
      const { data } = await api.delete(`/groups/${groupId}/templates/${templateId}`);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group', groupId] }),
  });
}

export function useSendPaymentReminder(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ toUserId, message }: { toUserId: string; message?: string }) => {
      const { data } = await api.post(`/groups/${groupId}/reminders`, { toUserId, message });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useRecurringExpenses() {
  return useQuery({
    queryKey: ['recurring-expenses'],
    queryFn: async () => {
      const { data } = await api.get('/expenses/recurring/list');
      return data.data;
    },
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

export function useSettlementPlan(groupId: string) {
  return useQuery({
    queryKey: ['settlement-plan', groupId],
    queryFn: async () => {
      const { data } = await api.get(`/groups/${groupId}/settlement-plan`);
      return data.data;
    },
    enabled: !!groupId,
  });
}

export function useMonthlyGroupReport(groupId: string, month: string) {
  return useQuery({
    queryKey: ['monthly-group-report', groupId, month],
    queryFn: async () => {
      const { data } = await api.get(`/groups/${groupId}/reports/monthly`, { params: { month } });
      return data.data;
    },
    enabled: !!groupId && !!month,
  });
}

export function usePermanentlyDeleteGroup(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (confirmation: string) => {
      const { data } = await api.delete(`/groups/${groupId}/permanent`, {
        data: { confirmation },
      });
      return data;
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['group', groupId] });
      queryClient.removeQueries({ queryKey: ['group-balances', groupId] });
      queryClient.removeQueries({ queryKey: ['group-details', groupId] });
      queryClient.removeQueries({ queryKey: ['group-pending-invitations', groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
    },
  });
}

export function useRestoreGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (groupId: string) => {
      const { data } = await api.post(`/groups/${groupId}/restore`);
      return data.data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group'] });
    },
  });
}

export function useRemoveGroupMember(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { data } = await api.delete(`/groups/${groupId}/members/${memberId}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-details', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
    },
  });
}

// Hook to fetch pending (sent) invitations for a group
export function useGroupPendingInvitations(groupId: string) {
  return useQuery({
    queryKey: ['group-pending-invitations', groupId],
    queryFn: async () => {
      const { data } = await api.get(`/groups/${groupId}/pending-invitations`);
      return data.data as Array<{
        invitationId: string;
        type: 'registered' | 'email';
        user: { id?: string; name: string; email: string };
        message?: string;
        invitedAt: string;
      }>;
    },
    enabled: !!groupId,
  });
}

// Hook to cancel a pending group invitation
export function useCancelGroupInvitation(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (invitationId: string) => {
      const { data } = await api.delete(`/groups/${groupId}/invitations/${invitationId}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-pending-invitations', groupId] });
    },
  });
}

// Hook to send an email invitation to an unregistered user
export function useSendEmailInvite(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, message }: { email: string; message?: string }) => {
      const { data } = await api.post(`/groups/${groupId}/email-invite`, { email, message });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-pending-invitations', groupId] });
    },
  });
}

// Hook to fetch settlement history (optionally filtered by groupId)
export function useSettlementHistory(groupId?: string) {
  return useQuery({
    queryKey: ['settlements', groupId],
    queryFn: async () => {
      const params = groupId ? `?groupId=${groupId}` : '';
      const { data } = await api.get(`/settlements${params}`);
      return data.data as Array<{
        id: string;
        groupId?: string;
        sender: { id: string; name: string; email: string };
        receiver: { id: string; name: string; email: string };
        amount: number;
        currency: string;
        paymentMethod: string;
        notes?: string;
        status: string;
        date: string;
        canDelete: boolean;
      }>;
    },
  });
}

export function useDeleteSettlement(groupId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settlementId: string) => {
      const { data } = await api.delete(`/settlements/${settlementId}`);
      return data.data;
    },
    onMutate: async (settlementId) => {
      const key = ['settlements', groupId];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<any[]>(key);
      queryClient.setQueryData<any[]>(key, (current = []) => current.filter((item) => item.id !== settlementId));
      return { previous, key };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['settlements', groupId] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group-balances'] });
    },
  });
}

export function useRestoreSettlement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settlementId: string) => {
      const { data } = await api.post(`/settlements/${settlementId}/restore`);
      return data.data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group-balances'] });
    },
  });
}
