import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGroupDetails,
  useGroupBalances,
  useAddGroupMember,
  useAddGroupGuest,
  useRemoveGroupGuest,
  useRenameGroupGuest,
  useUpdateGroupSettings,
  useLeaveGroup,
  useDeleteGroup,
  usePermanentlyDeleteGroup,
  useGroupPendingInvitations,
  useCancelGroupInvitation,
  useSendEmailInvite,
  useRemoveGroupMember,
  useSetGroupClosed,
  useUpdateGroupMemberRole,
  useSendPaymentReminder,
  useRecurringExpenses,
  useUpdateRecurringExpense,
  useDeleteRecurringExpense,
  useSettlementPlan,
  useDeleteExpense,
} from '../../../hooks/useExpenses';
import { useAuthStore } from '../../../store/authStore';
import { currencySymbol } from '../../../utils/currency';

import { useCurrencyConversion } from '../../../hooks/useCurrencyConversion';
import { api } from '../../../services/api';
import { EXPENSE_CATEGORY_ICONS } from '../../../constants/expenseCategories';
import { createStyles } from './[id].styles';
import { exportGroupCsv, exportGroupPdf, type ExportDatePreset } from '../utils/groupExports';
import { MemberRoleModal, PermanentDeleteGroupModal } from '../components/GroupModals';
import { GroupSettingsTab } from '../components/GroupSettingsTab';
import { GroupExpensesTab } from '../components/GroupExpensesTab';
import { GroupBalancesTab } from '../components/GroupBalancesTab';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function GroupDetailsScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const { formatDisplayMinor } = useCurrencyConversion();

  const groupId = (params.id as string) || 'mock-group-id';
  const [activeTab, setActiveTab] = useState<'expenses' | 'balances' | 'settings'>('expenses');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newGuestName, setNewGuestName] = useState('');
  const [invitationMessage, setInvitationMessage] = useState('');
  const [expenseSearch, setExpenseSearch] = useState('');
  const [simplifyDebtsEnabled, setSimplifyDebtsEnabled] = useState<boolean | null>(null);
  const [budgetValue, setBudgetValue] = useState('');
  const [permanentDeleteOpen, setPermanentDeleteOpen] = useState(false);
  const [permanentDeleteConfirmation, setPermanentDeleteConfirmation] = useState('');
  const [loadingMoreExpenses, setLoadingMoreExpenses] = useState(false);
  const [roleMember, setRoleMember] = useState<any | null>(null);

  // Fetch group data and balances via TanStack query
  const {
    data: group,
    isLoading: groupLoading,
    isError: groupError,
    error: groupErrorDetails,
    refetch: refetchGroup,
    isFetching: groupFetching,
  } = useGroupDetails(groupId);

  useEffect(() => {
    if (group?.monthlyBudget !== undefined) {
      setBudgetValue(group.monthlyBudget > 0 ? (group.monthlyBudget / 100).toString() : '');
    }
  }, [group?.monthlyBudget]);

  useEffect(() => {
    if (typeof group?.simplifyDebts === 'boolean') {
      setSimplifyDebtsEnabled(group.simplifyDebts);
    }
  }, [groupId, group?.simplifyDebts]);

  const handleSaveBudget = () => {
    const val = parseFloat(budgetValue.trim());
    if (budgetValue.trim() !== '' && (isNaN(val) || val < 0)) {
      Alert.alert('Error', 'Please enter a valid budget amount');
      return;
    }

    const budgetMinor = budgetValue.trim() === '' ? 0 : Math.round(val * 100);

    updateSettingsMutation.mutate(
      { monthlyBudget: budgetMinor },
      {
        onSuccess: () => {
          Alert.alert('Success', 'Monthly budget updated successfully');
        },
        onError: (err: any) => {
          Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to update budget');
        },
      }
    );
  };
  const { data: balanceData } = useGroupBalances(groupId, activeTab === 'balances');
  const addMemberMutation = useAddGroupMember(groupId);
  const addGuestMutation = useAddGroupGuest(groupId);
  const removeGuestMutation = useRemoveGroupGuest(groupId);
  const renameGuestMutation = useRenameGroupGuest(groupId);
  const updateSettingsMutation = useUpdateGroupSettings(groupId);
  const leaveGroupMutation = useLeaveGroup(groupId);
  const deleteGroupMutation = useDeleteGroup(groupId);
  const permanentDeleteGroupMutation = usePermanentlyDeleteGroup(groupId);
  const { data: pendingInvitations, refetch: refetchPending } = useGroupPendingInvitations(groupId, activeTab === 'settings');
  const cancelInvitationMutation = useCancelGroupInvitation(groupId);
  const sendEmailInviteMutation = useSendEmailInvite(groupId);
  const removeMemberMutation = useRemoveGroupMember(groupId);
  const setGroupClosedMutation = useSetGroupClosed(groupId);
  const updateMemberRoleMutation = useUpdateGroupMemberRole(groupId);
  const sendReminderMutation = useSendPaymentReminder(groupId);
  const { data: recurringExpenses = [] } = useRecurringExpenses(activeTab === 'settings');
  const updateRecurringMutation = useUpdateRecurringExpense();
  const deleteRecurringMutation = useDeleteRecurringExpense();
  const { data: settlementPlan } = useSettlementPlan(groupId, activeTab === 'balances');
  const deleteExpenseMutation = useDeleteExpense(groupId);

  // Rich fallback mock data
  const mockGroup = group || {
    id: groupId,
    name: 'EuroTrip Summer 2026',
    category: 'trip',
    baseCurrency: 'INR',
    simplifyDebts: true,
    totalSpending: 125000,
    myNetBalance: 15000,
    members: [
      { id: 'u1', name: 'Nitin (You)', email: 'nitin@example.com', role: 'admin' },
      { id: 'u2', name: 'Aarav Sharma', email: 'aarav@example.com', role: 'member' },
      { id: 'u3', name: 'Priya Patel', email: 'priya@example.com', role: 'member' },
    ],
    expenses: [
      { id: 'e1', description: 'Train tickets', amount: 32000, payer: 'Aarav Sharma', myShare: 8000, date: '2026-07-10' },
      { id: 'e2', description: 'Airbnb deposit', amount: 80000, payer: 'Nitin (You)', myShare: 20000, date: '2026-07-09' },
      { id: 'e3', description: 'Dinner at Bistro', amount: 13000, payer: 'Priya Patel', myShare: 3250, date: '2026-07-08' },
    ],
  };

  const mockBalances = balanceData || {
    netBalances: [
      { userId: 'u1', name: 'Nitin (You)', balance: 15000 },
      { userId: 'u2', name: 'Aarav Sharma', balance: -8000 },
      { userId: 'u3', name: 'Priya Patel', balance: -7000 },
    ],
    simplifiedDebts: [
      { from: 'u2', fromName: 'Aarav Sharma', to: 'u1', toName: 'Nitin (You)', amount: 8000 },
      { from: 'u3', fromName: 'Priya Patel', to: 'u1', toName: 'Nitin (You)', amount: 7000 },
    ],
  };
  const groupCurrencySymbol = currencySymbol(mockGroup.baseCurrency);

  // Sync switch state from server on first load
  const resolvedSimplifyDebts =
    simplifyDebtsEnabled !== null ? simplifyDebtsEnabled : (group?.simplifyDebts ?? true);

  // Determine if current user is admin
  const currentMember = mockGroup.members?.find(
    (m: any) => m.email === currentUser?.email || m.id === currentUser?.id || m.userId === currentUser?.id
  );
  const isAdmin = currentMember?.role === 'admin' || currentMember?.role === 'owner' || String(mockGroup.createdBy || '') === String(currentUser?.id || '');
  const isOwner = String(mockGroup.createdBy || '') === String(currentUser?.id || '');

  const openMemberProfile = (member: any) => {
    const memberId = String(member.id || member.userId || '');
    if (!memberId) return;
    if (memberId === String(currentUser?.id || '')) {
      router.push('/profile');
      return;
    }
    router.push({
      pathname: '/(friend)/[id]',
      params: { id: memberId, name: member.name || 'Member', email: member.email || '', source: 'group' },
    });
  };

  const openMemberChat = (member: any) => {
    const memberId = String(member.id || member.userId || '');
    if (!memberId || memberId === String(currentUser?.id || '')) return;
    router.push({ pathname: '/(friend)/chat', params: { id: memberId, name: member.name || 'Member' } });
  };

  const handleMemberLongPress = (member: any) => {
    const isCurrentUser = String(member.id || member.userId || '') === String(currentUser?.id || '');
    Alert.alert(member.name || 'Group member', 'Choose what you want to do', [
      { text: 'View profile', onPress: () => openMemberProfile(member) },
      ...(!isCurrentUser ? [{ text: 'Open chat', onPress: () => openMemberChat(member) }] : []),
      { text: 'Close', style: 'cancel' },
    ]);
  };

  const loadMoreExpenses = async () => {
    if (!group?.expensesNextCursor || loadingMoreExpenses) return;
    setLoadingMoreExpenses(true);
    try {
      const response = await api.get(`/groups/${groupId}/expenses`, { params: { limit: 30, cursor: group.expensesNextCursor } });
      const page = response.data.data;
      queryClient.setQueryData<any>(['group', groupId], (current: any) => {
        if (!current) return current;
        const known = new Set((current.expenses || []).map((expense: any) => String(expense.id)));
        return { ...current, expenses: [...(current.expenses || []), ...page.items.filter((expense: any) => !known.has(String(expense.id)))], expensesNextCursor: page.nextCursor };
      });
    } catch (error: any) {
      Alert.alert('Unable to load expenses', error.response?.data?.error || 'Please try again.');
    } finally { setLoadingMoreExpenses(false); }
  };

  const handleExpenseLongPress = (expense: any) => {
    const isCreator = String(expense.createdBy || '') === String(currentUser?.id || '');
    if (!isCreator) {
      Alert.alert('Expense actions', 'Only the person who added this expense can edit or delete it.', [
        { text: 'View', onPress: () => router.push(`/(expense)/${expense.id}`) },
        { text: 'Close', style: 'cancel' },
      ]);
      return;
    }
    Alert.alert(expense.description, 'Choose an action', [
      { text: 'Edit', onPress: () => router.push({ pathname: '/(expense)/add', params: { expenseId: expense.id } }) },
      { text: 'Delete', style: 'destructive', onPress: () => Alert.alert('Delete expense?', 'Balances will be recalculated and the expense can be restored from Activity.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteExpenseMutation.mutate(expense.id, { onError: (error: any) => Alert.alert('Error', error.response?.data?.error || 'Failed to delete expense') }) },
      ]) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleAddMember = () => {
    if (!newMemberEmail.trim() || !newMemberEmail.includes('@')) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }
    const emailToAdd = newMemberEmail.trim().toLowerCase();
    addMemberMutation.mutate(emailToAdd, {
      onSuccess: () => {
        setNewMemberEmail('');
        refetchPending();
        Alert.alert('Invitation Sent', 'The user will receive a group invite to accept.');
      },
      onError: (err: any) => {
        const code = err.response?.data?.code;
        const errMsg = err.response?.data?.error || err.message || 'Failed to send invite';

        if (code === 'USER_NOT_REGISTERED') {
          Alert.alert(
            'User Not Registered',
            `"${emailToAdd}" is not registered on SplitGrid yet.\n\nDo you want to send them an email invitation to register and join this group?`,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Send Email Invite',
                onPress: () => {
                  sendEmailInviteMutation.mutate({
                    email: emailToAdd,
                    message: invitationMessage.trim() || undefined,
                  }, {
                    onSuccess: () => {
                      setNewMemberEmail('');
                      setInvitationMessage('');
                      refetchPending();
                      Alert.alert(
                        'Invitation Sent! 📧',
                        `An email invitation to register and join this group has been sent to ${emailToAdd}.`
                      );
                    },
                    onError: (e: any) =>
                      Alert.alert('Error', e.response?.data?.error || 'Failed to send email invitation'),
                  });
                },
              },
            ]
          );
        } else {
          Alert.alert('Error', errMsg);
        }
      },
    });
  };

  const handleAddGuest = () => {
    const name = newGuestName.trim();
    if (!name) return;
    addGuestMutation.mutate(name, {
      onSuccess: () => setNewGuestName(''),
      onError: (error: any) => Alert.alert('Could not add guest', error.response?.data?.error || error.message),
    });
  };

  const handleRemoveGuest = (guest: any) => {
    Alert.alert('Remove temporary member?', guest.name + ' can only be removed when their balance is zero.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => removeGuestMutation.mutate(String(guest.id), {
          onError: (error: any) => Alert.alert('Cannot remove guest', error.response?.data?.error || error.message),
        }),
      },
    ]);
  };
  const handleToggleSimplifyDebts = (value: boolean) => {
    setSimplifyDebtsEnabled(value);
    updateSettingsMutation.mutate(
      { simplifyDebts: value },
      {
        onSuccess: (updated: any) => {
          setSimplifyDebtsEnabled(updated.simplifyDebts);
        },
        onError: () => {
          // Revert on failure
          setSimplifyDebtsEnabled(!value);
          Alert.alert('Error', 'Failed to update settings');
        },
      }
    );
  };

  const handleLeaveGroup = () => {
    Alert.alert(
      'Leave Group',
      'Are you sure you want to leave this group? You will lose access to all expenses.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => {
            leaveGroupMutation.mutate(undefined, {
              onSuccess: () => {
                Alert.alert('Left Group', 'You have left the group.');
                router.replace('/(tabs)/dashboard');
              },
              onError: (err: any) => {
                Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to leave group');
              },
            });
          },
        },
      ]
    );
  };

  const handleDeleteGroup = () => {
    Alert.alert(
      'Delete Group',
      'This will hide the group and its transactions. You can restore it later from Activity.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteGroupMutation.mutate(undefined, {
              onSuccess: () => {
                Alert.alert('Group deleted', 'You can restore this group from Activity.');
                router.replace('/(tabs)/dashboard');
              },
              onError: (err: any) => {
                Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to delete group');
              },
            });
          },
        },
      ]
    );
  };

  const handleChangeRole = (member: any) => {
    setRoleMember(member);
  };
  const handleExportCSV = (preset: ExportDatePreset = 'all') => exportGroupCsv(mockGroup, preset);

  const handleExportPDF = (preset: ExportDatePreset = 'all') => exportGroupPdf(mockGroup, mockBalances, groupCurrencySymbol, preset);

  // Mock data has been relocated to top of component body

  if (groupLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.accent} />
        <Text style={styles.loadingText}>Fetching group transactions...</Text>
      </View>
    );
  }

  if (groupError || !group) {
    const errorMessage = (groupErrorDetails as any)?.response?.data?.error
      || (groupErrorDetails as any)?.message
      || 'Unable to load this group.';
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadErrorTitle}>Could not load group</Text>
        <Text style={styles.loadErrorText}>{errorMessage}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetchGroup()} disabled={groupFetching}>
          {groupFetching ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.retryButtonText}>Try Again</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.backToGroupsButton} onPress={() => router.replace('/(tabs)/dashboard')}>
          <Text style={styles.backToGroupsText}>Back to Groups</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const filteredExpenses = (mockGroup.expenses || []).filter((e: any) =>
    !expenseSearch.trim() ||
    (e.description || '').toLowerCase().includes(expenseSearch.toLowerCase()) ||
    (e.payer || '').toLowerCase().includes(expenseSearch.toLowerCase())
  );

  // Group Analytics Calculations
  const totalGroupSpending = mockGroup.totalSpending || 0;
  const categorySpending: Record<string, number> = {};
  const payerContributions: Record<string, number> = {};

  (mockGroup.expenses || []).forEach((exp: any) => {
    const cat = exp.category || 'other';
    categorySpending[cat] = (categorySpending[cat] || 0) + exp.amount;
    
    const payerName = exp.payer || 'Other';
    payerContributions[payerName] = (payerContributions[payerName] || 0) + exp.amount;
  });

  const categoryAnalytics = Object.entries(categorySpending).map(([cat, amt]) => ({
    category: cat,
    amount: amt,
    percentage: totalGroupSpending > 0 ? (amt / totalGroupSpending) * 100 : 0,
  })).sort((a, b) => b.amount - a.amount);

  const contributorAnalytics = Object.entries(payerContributions).map(([name, amt]) => ({
    name,
    amount: amt,
    percentage: totalGroupSpending > 0 ? (amt / totalGroupSpending) * 100 : 0,
  })).sort((a, b) => b.amount - a.amount);

  const renderExpenseItem = ({ item }: any) => {
    const categoryIcon = EXPENSE_CATEGORY_ICONS[item.category] || EXPENSE_CATEGORY_ICONS.other;

    return (
      <TouchableOpacity
        style={styles.expenseItem}
        onPress={() => router.push(`/(expense)/${item.id}`)}
        onLongPress={() => handleExpenseLongPress(item)}
        delayLongPress={350}
      >
        <View style={styles.expenseLeft}>
          <View style={styles.categoryCircle}>
            <Text style={{ fontSize: 18 }}>{categoryIcon}</Text>
          </View>
          <View style={{ marginLeft: 12 }}>
          <Text style={styles.expenseTitle}>{item.description}</Text>
          <Text style={styles.expenseMeta}>Paid by {item.payer} • {item.date}</Text>
        </View>
      </View>
      <View style={styles.expenseRight}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Actions for ' + item.description} style={styles.expenseMenuButton} onPress={(event) => { event.stopPropagation(); handleExpenseLongPress(item); }}>
          <Text style={styles.expenseMenuText}>...</Text>
        </TouchableOpacity>
        <Text style={styles.expenseAmount}>{formatDisplayMinor(item.amount, mockGroup.baseCurrency)}</Text>
        <Text style={styles.expenseSubtext}>Your share: {formatDisplayMinor(item.myShare, mockGroup.baseCurrency)}</Text>
      </View>
    </TouchableOpacity>
    );
  };

  const expensesModel = { expenseSearch, setExpenseSearch, filteredExpenses, renderExpenseItem, loadMoreExpenses, loadingMoreExpenses, group };
  const balancesModel = { mockGroup, formatDisplayMinor, mockBalances, openMemberProfile, handleMemberLongPress, currentUser, sendReminderMutation, settlementPlan, router, groupId, categoryAnalytics, contributorAnalytics };
  const settingsModel = { resolvedSimplifyDebts, handleToggleSimplifyDebts, updateSettingsMutation, isAdmin, handleExportCSV, handleExportPDF, router, groupId, mockGroup, groupCurrencySymbol, budgetValue, setBudgetValue, handleSaveBudget, recurringExpenses, updateRecurringMutation, deleteRecurringMutation, openMemberProfile, handleMemberLongPress, isOwner, currentUser, updateMemberRoleMutation, handleChangeRole, removeMemberMutation, pendingInvitations, cancelInvitationMutation, refetchPending, newMemberEmail, setNewMemberEmail, handleAddMember, addMemberMutation, newGuestName, setNewGuestName, handleAddGuest, addGuestMutation, removeGuestMutation, renameGuestMutation, handleRemoveGuest, invitationMessage, setInvitationMessage, setGroupClosedMutation, handleLeaveGroup, leaveGroupMutation, handleDeleteGroup, deleteGroupMutation, setPermanentDeleteConfirmation, setPermanentDeleteOpen };



  return (
    <View style={styles.container}>
      {/* Header Banner */}
      <View style={styles.headerBanner}>
        <Text style={styles.groupCategory}>
          {(() => {
            const GROUP_CATEGORY_ICONS: Record<string, string> = {
              personal: '👤', family: '👪', friends: '🤝', project: '📋',
              trip: '✈️',
              home: '🏠',
              couple: '💑',
              event: '🎉',
              office: '💼',
              other: '📦',
            };
            const icon = GROUP_CATEGORY_ICONS[mockGroup.category] || '📦';
            const label = mockGroup.category ? mockGroup.category.toUpperCase() : 'OTHER';
            return `${icon} ${label}`;
          })()}
        </Text>
        <Text style={styles.groupName}>{mockGroup.name}</Text>
        {mockGroup.isClosed && <Text style={styles.closedHeaderBadge}>CLOSED • READ ONLY</Text>}

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Spent</Text>
        <Text style={styles.statValue}>{formatDisplayMinor(mockGroup.totalSpending, mockGroup.baseCurrency)}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Your Balance</Text>
            <Text
              style={[
                styles.statValue,
                { color: mockGroup.myNetBalance >= 0 ? theme.success : theme.warning },
              ]}
            >
              {mockGroup.myNetBalance >= 0 ? '+' : '-'}
              {formatDisplayMinor(Math.abs(mockGroup.myNetBalance), mockGroup.baseCurrency)}
            </Text>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {(['expenses', 'balances', 'settings'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabButton, activeTab === tab && styles.tabButtonActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'expenses' ? 'Expenses' : tab === 'balances' ? 'Balances' : '⚙️ Settings'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tab Content */}
      {activeTab === 'expenses' ? (
        <GroupExpensesTab model={expensesModel} />
      ) : activeTab === 'balances' ? (
        <GroupBalancesTab model={balancesModel} />
      ) : (
        <GroupSettingsTab model={settingsModel} />
      )}

      {/* FAB — only on expenses tab */}
      {activeTab === 'expenses' && !mockGroup.isClosed && currentMember?.role !== 'viewer' && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Add expense to group"
          style={styles.fab}
          onPress={() => router.push({ pathname: '/(expense)/add', params: { groupId } })}
        >
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}

      <MemberRoleModal
        member={roleMember}
        pending={updateMemberRoleMutation.isPending}
        onClose={() => setRoleMember(null)}
        onSelect={(role) => updateMemberRoleMutation.mutate(
          { memberId: roleMember.id, role },
          {
            onSuccess: () => setRoleMember(null),
            onError: (error: any) => Alert.alert('Role update failed', error.response?.data?.error || error.message),
          },
        )}
      />
      <PermanentDeleteGroupModal
        visible={permanentDeleteOpen}
        groupName={mockGroup.name}
        confirmation={permanentDeleteConfirmation}
        pending={permanentDeleteGroupMutation.isPending}
        onConfirmationChange={setPermanentDeleteConfirmation}
        onCancel={() => setPermanentDeleteOpen(false)}
        onDelete={() => permanentDeleteGroupMutation.mutate(permanentDeleteConfirmation, {
          onSuccess: () => {
            setPermanentDeleteOpen(false);
            router.replace('/(tabs)/dashboard');
            Alert.alert('Permanently deleted', 'The group and all related data have been erased.');
          },
          onError: (err: any) => Alert.alert('Deletion failed', err.response?.data?.error || err.message || 'Unable to permanently delete this group.'),
        })}
      />
    </View>
  );
}
