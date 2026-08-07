import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { readOfflineCache, writeOfflineCache } from '../../../services/offlineCache';

export function useSettlementPlan(groupId: string, enabled = true) {
  return useQuery({
    queryKey: ['settlement-plan', groupId],
    queryFn: async () => {
      const { data } = await api.get(`/groups/${groupId}/settlement-plan`);
      return data.data;
    },
    enabled: !!groupId && enabled,
  });
}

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
