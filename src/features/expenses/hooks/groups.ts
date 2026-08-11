import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { readOfflineCache, writeOfflineCache } from '../../../services/offlineCache';

export function useGroupDetails(groupId: string) {
  return useQuery({
    queryKey: ['group', groupId],
    queryFn: async () => {
      try {
        const { data } = await api.get(`/groups/${groupId}`, { timeout: 15000, params: { expenseLimit: 30 } });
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
    staleTime: 30_000,
    refetchOnMount: true,
    refetchOnReconnect: true,
  });
}

export function useGroupBalances(groupId: string, enabled = true) {
  return useQuery({
    queryKey: ['group-balances', groupId],
    queryFn: async () => {
      const { data } = await api.get(`/groups/${groupId}/balances`);
      return data.data;
    },
    enabled: !!groupId && enabled,
  });
}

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

export function useAddGroupGuest(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { data } = await api.post('/groups/' + groupId + '/guests', { name });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
    },
  });
}

export function useRemoveGroupGuest(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (guestId: string) => {
      const { data } = await api.delete('/groups/' + groupId + '/guests/' + guestId);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
    },
  });
}
export function useGroupInvitations() {
  return useQuery({
    queryKey: ['group-invitations'],
    queryFn: async () => {
      const { data } = await api.get('/groups/invitations');
      return data.data; // List of pending group invitations
    },
  });
}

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

export function useGroupPendingInvitations(groupId: string, enabled = true) {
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
    enabled: !!groupId && enabled,
  });
}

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

export function useRenameGroupGuest(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { guestId: string; name: string }) => {
      const { data } = await api.patch('/groups/' + groupId + '/guests/' + input.guestId, { name: input.name });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] });
    },
  });
}
