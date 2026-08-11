import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../services/api';
import type { Contract, ContractDetails, ContractStatus, ContractTransaction } from '../types';

export function useContracts() {
  return useQuery<Contract[]>({
    queryKey: ['contracts'],
    queryFn: async () => {
      const { data } = await api.get('/contracts');
      return data.data;
    },
  });
}

export interface CreateContractInput {
  name: string;
  clientName: string;
  reference?: string;
  description?: string;
  budgetAmount: number;
  currency: string;
  status?: ContractStatus;
}

export function useCreateContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateContractInput) => {
      const { data } = await api.post('/contracts', input);
      return data.data as Contract;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contracts'] }),
  });
}

export function useContractDetails(contractId: string) {
  return useQuery<ContractDetails>({
    queryKey: ['contract', contractId],
    queryFn: async () => {
      const { data } = await api.get(`/contracts/${contractId}`);
      return data.data;
    },
    enabled: Boolean(contractId),
  });
}

export interface ContractTransactionInput {
  type: 'received' | 'expense';
  amount: number;
  date?: string;
  purpose: string;
  category: string;
  paidTo?: string;
  labourMemberId?: string;
  expenseKind?: 'labour' | 'other';
  paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other';
  notes?: string;
}

export function useAddContractTransaction(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ContractTransactionInput) => {
      const { data } = await api.post(`/contracts/${contractId}/transactions`, input);
      return data.data as { transaction: ContractTransaction };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract', contractId] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}

export function useUpdateContractTransaction(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ transactionId, input }: { transactionId: string; input: ContractTransactionInput }) => {
      const { data } = await api.patch(`/contracts/${contractId}/transactions/${transactionId}`, input);
      return data.data as { transaction: ContractTransaction };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-transactions', contractId] });
      queryClient.invalidateQueries({ queryKey: ['contract', contractId] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}

export function useContractTransactions(contractId: string, type: 'all' | 'received' | 'expense') {
  return useQuery<ContractTransaction[]>({
    queryKey: ['contract-transactions', contractId, type],
    queryFn: async () => {
      const { data } = await api.get(`/contracts/${contractId}/transactions`, { params: type === 'all' ? {} : { type } });
      return data.data;
    },
    enabled: Boolean(contractId),
  });
}

export function useDeleteContractTransaction(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (transactionId: string) => api.delete(`/contracts/${contractId}/transactions/${transactionId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-transactions', contractId] });
      queryClient.invalidateQueries({ queryKey: ['contract', contractId] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}

export function useUpdateContract(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<CreateContractInput>) => {
      const { data } = await api.patch(`/contracts/${contractId}`, input);
      return data.data as Contract;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract', contractId] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}

export function useAddContractMember(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { email: string; role: 'manager' | 'accountant' | 'viewer' }) => api.post(`/contracts/${contractId}/members`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contract', contractId] }),
  });
}

export function useUpdateContractMember(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: 'manager' | 'accountant' | 'viewer' }) => api.patch(`/contracts/${contractId}/members/${memberId}`, { role }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contract', contractId] }),
  });
}

export function useRemoveContractMember(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => api.delete(`/contracts/${contractId}/members/${memberId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contract', contractId] }),
  });
}

export function useDeleteContract(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (confirmation: string) => {
      const { data } = await api.delete('/contracts/' + contractId, { data: { confirmation } });
      return data;
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['contract', contractId] });
      queryClient.removeQueries({ queryKey: ['contract-transactions', contractId] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}
export function useAddContractLabourMember(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: async (name: string) => (await api.post(`/contracts/${contractId}/labour-members`, { name })).data.data, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contract', contractId] }) });
}

export function useRenameContractLabourMember(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: async ({ labourMemberId, name }: { labourMemberId: string; name: string }) => (await api.patch(`/contracts/${contractId}/labour-members/${labourMemberId}`, { name })).data.data, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['contract', contractId] }); queryClient.invalidateQueries({ queryKey: ['contract-transactions', contractId] }); } });
}

export function useRemoveContractLabourMember(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: async (labourMemberId: string) => api.delete(`/contracts/${contractId}/labour-members/${labourMemberId}`), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['contract', contractId] }); queryClient.invalidateQueries({ queryKey: ['contract-transactions', contractId] }); } });
}