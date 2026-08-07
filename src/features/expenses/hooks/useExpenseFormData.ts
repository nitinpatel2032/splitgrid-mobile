import { useQuery } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { readOfflineCache, writeOfflineCache } from '../../../services/offlineCache';
import type { EditableExpense, ExpenseGroup, ExpenseGroupDetails } from '../types';

async function fetchGroups(): Promise<ExpenseGroup[]> {
  try {
    const { data } = await api.get('/groups');
    await writeOfflineCache('groups', data.data);
    return data.data;
  } catch (error: any) {
    if (!error.response) {
      const cached = await readOfflineCache<ExpenseGroup[]>('groups');
      if (cached) return cached;
    }
    throw error;
  }
}

async function fetchExpense(id: string): Promise<EditableExpense> {
  const { data } = await api.get(`/expenses/${id}`);
  return data.data;
}

async function fetchGroup(id: string): Promise<ExpenseGroupDetails> {
  try {
    const { data } = await api.get(`/groups/${id}`);
    await writeOfflineCache(`group-${id}`, data.data);
    return data.data;
  } catch (error: any) {
    if (!error.response) {
      const cached = await readOfflineCache<ExpenseGroupDetails>(`group-${id}`);
      if (cached) return cached;
    }
    throw error;
  }
}

export function useExpenseFormData(groupId: string, expenseId?: string) {
  const groups = useQuery({ queryKey: ['groups'], queryFn: fetchGroups });
  const expense = useQuery({
    queryKey: ['expense-to-edit', expenseId],
    queryFn: () => fetchExpense(expenseId!),
    enabled: !!expenseId,
  });
  const group = useQuery({
    queryKey: ['group-details', groupId],
    queryFn: () => fetchGroup(groupId),
    enabled: !!groupId,
  });

  return {
    groups: groups.data,
    groupsLoading: groups.isLoading,
    expenseToEdit: expense.data,
    editLoading: expense.isLoading,
    groupDetails: group.data,
  };
}
