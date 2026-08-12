import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../services/api';
import type { Project, ProjectDetails, ProjectStatus, ProjectTransaction } from '../types';

export function useProjects() {
  return useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: async () => {
      const { data } = await api.get('/projects');
      return data.data;
    },
  });
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  budgetAmount?: number;
  currency: string;
  status?: ProjectStatus;
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateProjectInput) => {
      const { data } = await api.post('/projects', input);
      return data.data as Project;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects'] }),
  });
}

export function useProjectDetails(projectId: string) {
  return useQuery<ProjectDetails>({
    queryKey: ['project', projectId],
    queryFn: async () => {
      const { data } = await api.get(`/projects/${projectId}`);
      return data.data;
    },
    enabled: Boolean(projectId),
  });
}

export interface ProjectTransactionInput {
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

export function useAddProjectTransaction(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProjectTransactionInput) => {
      const { data } = await api.post(`/projects/${projectId}/transactions`, input);
      return data.data as { transaction: ProjectTransaction };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useUpdateProjectTransaction(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ transactionId, input }: { transactionId: string; input: ProjectTransactionInput }) => {
      const { data } = await api.patch(`/projects/${projectId}/transactions/${transactionId}`, input);
      return data.data as { transaction: ProjectTransaction };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-transactions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useProjectTransactions(projectId: string, type: 'all' | 'received' | 'expense') {
  return useQuery<ProjectTransaction[]>({
    queryKey: ['project-transactions', projectId, type],
    queryFn: async () => {
      const { data } = await api.get(`/projects/${projectId}/transactions`, { params: type === 'all' ? {} : { type } });
      return data.data;
    },
    enabled: Boolean(projectId),
  });
}

export function useDeleteProjectTransaction(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (transactionId: string) => api.delete(`/projects/${projectId}/transactions/${transactionId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-transactions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useUpdateProject(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<CreateProjectInput>) => {
      const { data } = await api.patch(`/projects/${projectId}`, input);
      return data.data as Project;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useAddProjectMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { email: string; role: 'manager' | 'accountant' | 'viewer' }) => api.post(`/projects/${projectId}/members`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
  });
}

export function useUpdateProjectMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: 'manager' | 'accountant' | 'viewer' }) => api.patch(`/projects/${projectId}/members/${memberId}`, { role }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
  });
}

export function useRemoveProjectMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => api.delete(`/projects/${projectId}/members/${memberId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
  });
}

export function useDeleteProject(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (confirmation: string) => {
      const { data } = await api.delete('/projects/' + projectId, { data: { confirmation } });
      return data;
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['project', projectId] });
      queryClient.removeQueries({ queryKey: ['project-transactions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}
export function useAddProjectLabourMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: async (name: string) => (await api.post(`/projects/${projectId}/labour-members`, { name })).data.data, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project', projectId] }) });
}

export function useRenameProjectLabourMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: async ({ labourMemberId, name }: { labourMemberId: string; name: string }) => (await api.patch(`/projects/${projectId}/labour-members/${labourMemberId}`, { name })).data.data, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['project', projectId] }); queryClient.invalidateQueries({ queryKey: ['project-transactions', projectId] }); } });
}

export function useRemoveProjectLabourMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: async (labourMemberId: string) => api.delete(`/projects/${projectId}/labour-members/${labourMemberId}`), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['project', projectId] }); queryClient.invalidateQueries({ queryKey: ['project-transactions', projectId] }); } });
}