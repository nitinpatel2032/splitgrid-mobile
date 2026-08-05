import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  Alert,
  TextInput,
  Switch,
  Share,
  Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGroupDetails,
  useGroupBalances,
  useAddGroupMember,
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
} from '../../hooks/useExpenses';
import { useAuthStore } from '../../store/authStore';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { currencySymbol } from '../../utils/currency';
import { THEME } from '../../ui/theme';
import { useCurrencyConversion } from '../../hooks/useCurrencyConversion';
import { api } from '../../services/api';
import { EXPENSE_CATEGORY_ICONS } from '../../constants/expenseCategories';

export default function GroupDetailsScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const { formatDisplayMinor } = useCurrencyConversion();

  const groupId = (params.id as string) || 'mock-group-id';
  const [activeTab, setActiveTab] = useState<'expenses' | 'balances' | 'settings'>('expenses');
  const [newMemberEmail, setNewMemberEmail] = useState('');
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
  const handleExportCSV = async () => {
    try {
      const expenses = mockGroup.expenses || [];
      if (expenses.length === 0) {
        Alert.alert('No Expenses', 'There are no expenses in this group to export.');
        return;
      }

      const headers = ['Description', 'Total Cost', 'Paid By', 'Your Share', 'Date', 'Category'];
      const rows = expenses.map((exp: any) => [
        `"${(exp.description || '').replace(/"/g, '""')}"`,
        (exp.amount / 100).toFixed(2),
        `"${(exp.payer || '').replace(/"/g, '""')}"`,
        (exp.myShare / 100).toFixed(2),
        exp.date || '',
        exp.category || 'other',
      ]);

      const csvContent = [headers.join(','), ...rows.map((row: any) => row.join(','))].join('\n');

      await Share.share({
        message: csvContent,
        title: `${mockGroup.name} Expense Ledger.csv`,
      });
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to export CSV');
    }
  };

  const handleExportPDF = async () => {
    try {
      const CATEGORY_LABELS: Record<string, string> = {
        dining: 'Food 🍔',
        travel: 'Travel ✈️',
        groceries: 'Groceries 🛒',
        rent: 'Rent 🏠',
        entertainment: 'Entertainment 🍿',
        other: 'Other 📦',
      };
      
      const catTotals: Record<string, number> = {};
      mockGroup.expenses?.forEach((exp: any) => {
        const cat = exp.category || 'other';
        catTotals[cat] = (catTotals[cat] || 0) + exp.amount;
      });

      const totalExpSum = Object.values(catTotals).reduce((sum, val) => sum + val, 0);

      const categoryBreakdownRows = Object.entries(catTotals).map(([cat, amount]) => {
        const label = CATEGORY_LABELS[cat] || cat;
        const percentage = totalExpSum > 0 ? (amount / totalExpSum) * 100 : 0;
        return `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left;">${label}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: 600;">${groupCurrencySymbol}${(amount / 100).toFixed(2)}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; color: #6B7280;">${percentage.toFixed(0)}%</td>
          </tr>
        `;
      }).join('');

      const balanceRows = (mockBalances.netBalances || []).map((nb: any) => {
        const isOwed = nb.balance >= 0;
        const valColor = isOwed ? '#10B981' : '#EF4444';
        const symbol = isOwed ? '+' : '';
        const statusText = isOwed ? 'Gets back' : 'Owes';
        return `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; font-weight: 500;">${nb.name}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: center; color: #6B7280;">${statusText}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: bold; color: ${valColor};">${symbol}${groupCurrencySymbol}${(nb.balance / 100).toFixed(2)}</td>
          </tr>
        `;
      }).join('');

      const debtRows = mockBalances.simplifiedDebts.length === 0 
        ? `<tr><td colspan="3" style="padding: 16px; text-align: center; color: #9CA3AF; font-style: italic;">Everything is fully settled! 🎉</td></tr>`
        : mockBalances.simplifiedDebts.map((debt: any) => `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; font-weight: 500;">${debt.fromName}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: center; color: #6B7280;">owes</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: bold; color: #EF4444;">${groupCurrencySymbol}${(debt.amount / 100).toFixed(2)} to ${debt.toName}</td>
          </tr>
        `).join('');

      const ledgerRows = (mockGroup.expenses || []).map((exp: any) => `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left;">${exp.date || '—'}</td>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; font-weight: 500;">${exp.description}</td>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; color: #4F46E5;">${CATEGORY_LABELS[exp.category] || exp.category}</td>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; color: #4B5563;">${exp.payer}</td>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: bold; color: #111827;">${groupCurrencySymbol}${(exp.amount / 100).toFixed(2)}</td>
        </tr>
      `).join('');

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <title>${mockGroup.name} Report</title>
          <style>
            body {
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
              color: #1F2937;
              padding: 24px;
              background-color: #ffffff;
            }
            .header-container {
              border-bottom: 3px solid #4F46E5;
              padding-bottom: 16px;
              margin-bottom: 24px;
            }
            .group-title {
              font-size: 28px;
              font-weight: bold;
              color: #111827;
              margin: 0;
            }
            .group-subtitle {
              font-size: 14px;
              color: #4F46E5;
              text-transform: uppercase;
              letter-spacing: 1px;
              font-weight: bold;
              margin-top: 4px;
              margin-bottom: 0;
            }
            .stats-grid {
              display: flex;
              justify-content: space-between;
              background-color: #F9FAFB;
              border: 1px solid #E5E7EB;
              border-radius: 8px;
              padding: 16px;
              margin-bottom: 24px;
            }
            .stat-box {
              flex: 1;
              text-align: center;
            }
            .stat-box:not(:last-child) {
              border-right: 1px solid #E5E7EB;
            }
            .stat-label {
              font-size: 11px;
              color: #6B7280;
              text-transform: uppercase;
              font-weight: bold;
              margin-bottom: 4px;
            }
            .stat-value {
              font-size: 20px;
              font-weight: bold;
              color: #111827;
            }
            .section-title {
              font-size: 18px;
              font-weight: bold;
              color: #111827;
              margin-top: 28px;
              margin-bottom: 12px;
              border-left: 4px solid #14B8A6;
              padding-left: 10px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 20px;
            }
            th {
              background-color: #F3F4F6;
              color: #374151;
              font-weight: bold;
              padding: 10px;
              font-size: 13px;
              border-bottom: 2px solid #E5E7EB;
            }
            .footer {
              text-align: center;
              font-size: 11px;
              color: #9CA3AF;
              margin-top: 40px;
              border-top: 1px solid #E5E7EB;
              padding-top: 12px;
            }
          </style>
        </head>
        <body>
          <div class="header-container">
            <h1 class="group-title">${mockGroup.name}</h1>
            <p class="group-subtitle">SplitGrid Spending & Balance Sheet Report</p>
          </div>

          <div class="stats-grid">
            <div class="stat-box">
              <p class="stat-label">Total Spending</p>
              <p class="stat-value">${groupCurrencySymbol}${(mockGroup.totalSpending / 100).toFixed(2)}</p>
            </div>
            <div class="stat-box">
              <p class="stat-label">Members Count</p>
              <p class="stat-value">${mockGroup.members?.length || 0}</p>
            </div>
            <div class="stat-box">
              <p class="stat-label">Report Date</p>
              <p class="stat-value">${new Date().toLocaleDateString('en-IN')}</p>
            </div>
          </div>

          <h2 class="section-title">Member Net Balances</h2>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Member</th>
                <th style="text-align: center;">Status</th>
                <th style="text-align: right;">Net Balance</th>
              </tr>
            </thead>
            <tbody>
              ${balanceRows}
            </tbody>
          </table>

          <h2 class="section-title">Simplified Debts</h2>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Debtor</th>
                <th style="text-align: center;">Transit</th>
                <th style="text-align: right;">Settlement Amount</th>
              </tr>
            </thead>
            <tbody>
              ${debtRows}
            </tbody>
          </table>

          <h2 class="section-title">Category Spending Breakdown</h2>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Category</th>
                <th style="text-align: right;">Spent Amount</th>
                <th style="text-align: right;">Share Percentage</th>
              </tr>
            </thead>
            <tbody>
              ${categoryBreakdownRows}
            </tbody>
          </table>

          <h2 class="section-title">Complete Transaction Ledger</h2>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Date</th>
                <th style="text-align: left;">Description</th>
                <th style="text-align: left;">Category</th>
                <th style="text-align: left;">Paid By</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${ledgerRows}
            </tbody>
          </table>

          <div class="footer">
            Report automatically generated by SplitGrid on ${new Date().toLocaleDateString('en-IN')} at ${new Date().toLocaleTimeString('en-IN')}
          </div>
        </body>
        </html>
      `;

      const pdfResult = await Print.printToFileAsync({ html: htmlContent });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(pdfResult.uri, {
          mimeType: 'application/pdf',
          dialogTitle: `${mockGroup.name} Balance Sheet Report`,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('Download Completed', `PDF generated successfully at: ${pdfResult.uri}`);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to generate PDF report');
    }
  };

  // Mock data has been relocated to top of component body

  if (groupLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={THEME.accent} />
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
        <Text style={styles.expenseAmount}>{formatDisplayMinor(item.amount, mockGroup.baseCurrency)}</Text>
        <Text style={styles.expenseSubtext}>Your share: {formatDisplayMinor(item.myShare, mockGroup.baseCurrency)}</Text>
      </View>
    </TouchableOpacity>
    );
  };

  const renderSettingsTab = () => (
    <ScrollView contentContainerStyle={styles.listContent}>

      {/* Simplify Debts Toggle */}
      <View style={styles.settingsCard}>
        <View style={styles.settingsRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Simplify Debts</Text>
          </View>
          <Switch
            value={resolvedSimplifyDebts}
            onValueChange={handleToggleSimplifyDebts}
            thumbColor={resolvedSimplifyDebts ? THEME.accent : THEME.textMuted}
            trackColor={{ false: THEME.border, true: 'rgba(20,184,166,0.35)' }}
            disabled={updateSettingsMutation.isPending || !isAdmin}
          />
        </View>
      </View>

      {/* Export Group Ledger */}
      <View style={[styles.settingsCard, { marginTop: 8 }]}>
        <TouchableOpacity style={styles.exportRow} onPress={handleExportCSV}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Export Group Ledger</Text>
            <Text style={styles.settingsSubtitle}>
            </Text>
          </View>
          <Text style={{ fontSize: 20, color: THEME.accent, marginLeft: 12 }}>📥</Text>
        </TouchableOpacity>
      </View>

      {/* Export PDF Balance Sheet */}
      <View style={[styles.settingsCard, { marginTop: 8 }]}>
        <TouchableOpacity style={styles.exportRow} onPress={handleExportPDF}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Export PDF Balance Sheet</Text>
            <Text style={styles.settingsSubtitle}>
            </Text>
          </View>
          <Text style={{ fontSize: 20, color: THEME.accent, marginLeft: 12 }}>📄</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.settingsCard, { marginTop: 8 }]}>
        <TouchableOpacity style={styles.exportRow} onPress={() => router.push({ pathname: '/(group)/report', params: { groupId, groupName: mockGroup.name } })}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Monthly Reports</Text>
          </View>
          <Text style={{ color: THEME.primary, fontSize: 20 }}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Monthly Budget Setting */}
      <View style={[styles.settingsCard, { marginTop: 12 }]}>
        <View style={styles.settingsRow}>
          <View style={{ flex: 1, marginRight: 16 }}>
            <Text style={styles.settingsTitle}>Monthly Budget</Text>
            <Text style={styles.settingsSubtitle}>
              Set a monthly spending limit ({groupCurrencySymbol}).
            </Text>
            {!isAdmin && (
              <Text style={{ color: THEME.warning, fontSize: 10, marginTop: 4 }}>
                * Only group admins can edit the budget.
              </Text>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextInput
              style={[styles.budgetSettingsInput, !isAdmin && { opacity: 0.6, backgroundColor: THEME.background }]}
              placeholder="None"
              placeholderTextColor={THEME.textMuted}
              keyboardType="numeric"
              value={budgetValue}
              onChangeText={setBudgetValue}
              returnKeyType="done"
              editable={isAdmin}
            />
            {isAdmin && (
              <TouchableOpacity
                style={styles.budgetSaveBtn}
                onPress={handleSaveBudget}
                disabled={updateSettingsMutation.isPending}
              >
                {updateSettingsMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.budgetSaveBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      <View style={[styles.settingsCard, { marginTop: 12 }]}>
        <Text style={styles.settingsTitle}>Default Split</Text>
        <Text style={styles.settingsSubtitle}>
          Preselect how new expenses are divided. You can still adjust an individual expense.
        </Text>
        <View style={styles.defaultSplitActions}>
          {(['equal', 'percentage', 'shares'] as const).map((method) => {
            const active = mockGroup.defaultSplit?.method === method;
            return (
              <TouchableOpacity
                key={method}
                style={[styles.defaultSplitButton, active && styles.defaultSplitButtonActive]}
                disabled={!isAdmin || updateSettingsMutation.isPending || !mockGroup.members?.length}
                onPress={() => {
                  const count = mockGroup.members.length;
                  let assigned = 0;
                  const participants = mockGroup.members.map((member: any, index: number) => {
                    if (method === 'equal') return { userId: member.id };
                    if (method === 'shares') return { userId: member.id, value: 1 };
                    const value = index === count - 1 ? Number((100 - assigned).toFixed(4)) : Number((100 / count).toFixed(4));
                    assigned += value;
                    return { userId: member.id, value };
                  });
                  updateSettingsMutation.mutate({ defaultSplit: { method, participants } });
                }}
              >
                <Text style={[styles.defaultSplitButtonText, active && styles.defaultSplitButtonTextActive]}>
                  {method === 'equal' ? 'Equal' : method === 'percentage' ? 'Equal %' : '1 share each'}
                </Text>
              </TouchableOpacity>
            );
          })}
          {mockGroup.defaultSplit && isAdmin && (
            <TouchableOpacity style={styles.defaultSplitClear} onPress={() => updateSettingsMutation.mutate({ defaultSplit: null })}>
              <Text style={styles.defaultSplitClearText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>
        {!isAdmin && <Text style={styles.permissionHint}>Only the owner or an admin can change this setting.</Text>}
      </View>

      {recurringExpenses.filter((item: any) => String(item.groupId?._id || item.groupId) === groupId).length > 0 && (
        <View style={[styles.settingsCard, { marginTop: 12 }]}>
          <Text style={styles.settingsTitle}>Recurring Expenses</Text>
          <Text style={styles.settingsSubtitle}>Pause or cancel future automatic entries.</Text>
          {recurringExpenses
            .filter((item: any) => String(item.groupId?._id || item.groupId) === groupId)
            .map((item: any) => (
              <View key={item._id} style={styles.recurringRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName}>{item.description}</Text>
                  <Text style={styles.memberEmail}>
                    {item.frequency} • next {new Date(item.nextRunAt).toLocaleDateString('en-IN')}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.roleButton}
                  onPress={() => updateRecurringMutation.mutate({ id: item._id, isPaused: !item.isPaused })}
                >
                  <Text style={styles.roleButtonText}>{item.isPaused ? 'Resume' : 'Pause'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.removeMemberButton}
                  onPress={() => Alert.alert(
                    'Cancel future expenses?',
                    'Past expenses will remain unchanged.',
                    [
                      { text: 'Keep', style: 'cancel' },
                      { text: 'Cancel future', style: 'destructive', onPress: () => deleteRecurringMutation.mutate(item._id) },
                    ],
                  )}
                >
                  <Text style={styles.removeMemberButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            ))}
        </View>
      )}

      {/* Members Section */}
      <Text style={styles.sectionTitle}>Members ({mockGroup.members?.length || 0})</Text>
      <View style={styles.membersListContainer}>
        {mockGroup.members?.map((m: any) => (
          <View key={m.id || m.email} style={styles.memberItem}>
            <TouchableOpacity
              style={styles.memberProfileTarget}
              onPress={() => openMemberProfile(m)}
              onLongPress={() => handleMemberLongPress(m)}
              delayLongPress={350}
            >
              <View style={styles.memberAvatar}>
                <Text style={styles.memberAvatarText}>
                  {(m.name || m.email || 'U').substring(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{m.name || 'Pending Invitation'}</Text>
                <Text style={styles.memberEmail}>{m.email}</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.adminBadge}
              disabled={!isOwner || m.id === currentUser?.id || m.role === 'owner' || updateMemberRoleMutation.isPending}
              onPress={() => handleChangeRole(m)}
            >
              <Text style={styles.adminBadgeText}>
                {m.role === 'viewer' ? 'View only' : m.role === 'owner' ? 'Owner' : m.role === 'admin' ? 'Admin' : 'Member'}{isOwner && m.id !== currentUser?.id && m.role !== 'owner' ? ' ›' : ''}
              </Text>
            </TouchableOpacity>
            {isOwner && m.id !== currentUser?.id && (
              <TouchableOpacity
                style={styles.removeMemberButton}
                disabled={removeMemberMutation.isPending}
                onPress={() => Alert.alert(
                  'Remove member?',
                  `${m.name} can only be removed if their group balance is zero.`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Remove',
                      style: 'destructive',
                      onPress: () => removeMemberMutation.mutate(m.id, {
                        onError: (error: any) => Alert.alert('Cannot remove member', error.response?.data?.error || error.message),
                      }),
                    },
                  ],
                )}
              >
                <Text style={styles.removeMemberButtonText}>Remove</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>

      {/* Pending Invitations */}
      {pendingInvitations && pendingInvitations.length > 0 && (
        <View style={styles.pendingCard}>
          <Text style={styles.pendingCardTitle}>Pending Invitations ({pendingInvitations.length})</Text>
          {pendingInvitations.map((inv) => (
            <View key={inv.invitationId} style={styles.pendingRow}>
              <View style={styles.memberAvatar}>
                <Text style={styles.memberAvatarText}>
                  {(inv.user.name || inv.user.email).substring(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>
                  {inv.user.name}
                  <Text style={styles.invitationType}> · {inv.type === 'email' ? 'Not registered' : 'Registered'}</Text>
                </Text>
                <Text style={styles.memberEmail}>{inv.user.email}</Text>
                {inv.message ? <Text style={styles.invitationMessagePreview}>“{inv.message}”</Text> : null}
              </View>
              {isAdmin && (
                <TouchableOpacity
                  style={styles.cancelInviteBtn}
                  disabled={cancelInvitationMutation.isPending}
                  onPress={() => {
                    Alert.alert(
                      'Cancel Invitation',
                      `Cancel the invite sent to ${inv.user.name || inv.user.email}?`,
                      [
                        { text: 'No', style: 'cancel' },
                        {
                          text: 'Cancel Invite',
                          style: 'destructive',
                          onPress: () =>
                            cancelInvitationMutation.mutate(inv.invitationId, {
                              onSuccess: () => refetchPending(),
                              onError: (err: any) =>
                                Alert.alert('Error', err.response?.data?.error || 'Failed to cancel invite'),
                            }),
                        },
                      ]
                    );
                  }}
                >
                  <Text style={styles.cancelInviteBtnText}>✕ Cancel</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Invite Member Card */}
      <View style={styles.addMemberCard}>
        <Text style={styles.addMemberTitle}>Invite Member</Text>
        <View style={styles.addMemberInputRow}>
          <TextInput
            style={styles.addMemberInput}
            placeholder="Friend's email address..."
            placeholderTextColor={THEME.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={newMemberEmail}
            onChangeText={setNewMemberEmail}
          />
          <TouchableOpacity
            style={styles.addMemberBtn}
            onPress={handleAddMember}
            disabled={addMemberMutation.isPending}
          >
            {addMemberMutation.isPending ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.addMemberBtnText}>Send</Text>
            )}
          </TouchableOpacity>
        </View>
        <TextInput
          style={[styles.addMemberInput, styles.invitationMessageInput]}
          placeholder="Add a personal message (optional)"
          placeholderTextColor={THEME.textMuted}
          multiline
          maxLength={500}
          value={invitationMessage}
          onChangeText={setInvitationMessage}
        />
        <Text style={styles.invitationMessageCount}>{invitationMessage.length}/500</Text>
      </View>

      {isAdmin && (
        <View style={[styles.settingsCard, { marginTop: 12 }]}>
          <View style={styles.settingsRow}>
            <View style={{ flex: 1, marginRight: 14 }}>
              <Text style={styles.settingsTitle}>{mockGroup.isClosed ? 'Group Closed' : 'Close Group'}</Text>
              <Text style={styles.settingsSubtitle}>
                {mockGroup.isClosed
                  ? 'This ledger is read-only. Reopen it to add expenses or settlements.'
                  : 'Freeze this completed group without deleting its history.'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeGroupButton, mockGroup.isClosed && styles.reopenGroupButton]}
              disabled={setGroupClosedMutation.isPending}
              onPress={() => Alert.alert(
                mockGroup.isClosed ? 'Reopen group?' : 'Close group?',
                mockGroup.isClosed
                  ? 'Members will be able to add and change financial records again.'
                  : 'Expenses, settlements and templates will become read-only until reopened.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: mockGroup.isClosed ? 'Reopen' : 'Close group',
                    onPress: () => setGroupClosedMutation.mutate(!mockGroup.isClosed, {
                      onError: (error: any) => Alert.alert('Unable to update group', error.response?.data?.error || error.message),
                    }),
                  },
                ],
              )}
            >
              {setGroupClosedMutation.isPending
                ? <ActivityIndicator color="#FFFFFF" size="small" />
                : <Text style={styles.closeGroupButtonText}>{mockGroup.isClosed ? 'Reopen' : 'Close'}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Danger Zone */}
      <View style={styles.dangerZoneCard}>
        <Text style={styles.dangerZoneTitle}>Danger Zone</Text>

        {/* Leave Group Row */}
        <View style={styles.dangerRow}>
          <View style={styles.dangerTextContainer}>
            <Text style={styles.dangerRowTitle}>Leave Group</Text>
            <Text style={styles.dangerRowSubtitle}>Lose access to all group data and expenses.</Text>
          </View>
          <TouchableOpacity
            style={styles.dangerActionOutlineBtn}
            onPress={handleLeaveGroup}
            disabled={leaveGroupMutation.isPending}
          >
            {leaveGroupMutation.isPending ? (
              <ActivityIndicator color={THEME.warning} size="small" />
            ) : (
              <Text style={styles.dangerActionOutlineBtnTextWarning}>Leave</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Divider line if Admin */}
        {isOwner && <View style={styles.dangerDivider} />}

        {/* Delete Group Row */}
        {isOwner && (
          <View style={styles.dangerRow}>
            <View style={styles.dangerTextContainer}>
              <Text style={styles.dangerRowTitle}>Delete Group</Text>
            <Text style={styles.dangerRowSubtitle}>Hide this group now and restore it later from Activity.</Text>
            </View>
            <TouchableOpacity
              style={[styles.dangerActionOutlineBtn, styles.dangerActionOutlineBtnRed]}
              onPress={handleDeleteGroup}
              disabled={deleteGroupMutation.isPending}
            >
              {deleteGroupMutation.isPending ? (
                <ActivityIndicator color={THEME.danger} size="small" />
              ) : (
                <Text style={styles.dangerActionOutlineBtnTextDanger}>Delete</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
        {isOwner && <View style={styles.dangerDivider} />}
        {isOwner && (
          <View style={styles.dangerRow}>
            <View style={styles.dangerTextContainer}>
              <Text style={styles.dangerRowTitle}>Delete Permanently</Text>
              <Text style={styles.dangerRowSubtitle}>Erase the group, expenses, settlements, comments, invitations and activity forever.</Text>
            </View>
            <TouchableOpacity
              style={[styles.dangerActionOutlineBtn, styles.permanentDeleteButton]}
              onPress={() => {
                setPermanentDeleteConfirmation('');
                setPermanentDeleteOpen(true);
              }}
            >
              <Text style={styles.dangerActionOutlineBtnTextDanger}>Erase</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );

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
                { color: mockGroup.myNetBalance >= 0 ? THEME.success : THEME.warning },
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
        <View style={{ flex: 1 }}>
          {/* Search bar */}
          <View style={styles.searchBar}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Search expenses or payer..."
              placeholderTextColor={THEME.textMuted}
              value={expenseSearch}
              onChangeText={setExpenseSearch}
            />
            {expenseSearch.length > 0 && (
              <TouchableOpacity onPress={() => setExpenseSearch('')}>
                <Text style={{ color: THEME.textMuted, fontSize: 16, paddingHorizontal: 8 }}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
          <FlatList
            data={filteredExpenses}
            keyExtractor={(item) => item.id}
            renderItem={renderExpenseItem}
            contentContainerStyle={styles.listContent}
            onEndReached={() => { if (!expenseSearch) void loadMoreExpenses(); }}
            onEndReachedThreshold={0.45}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews
            ListFooterComponent={loadingMoreExpenses ? <ActivityIndicator color={THEME.accent} style={{ marginVertical: 16 }} /> : group?.expensesNextCursor && !expenseSearch ? <TouchableOpacity onPress={() => void loadMoreExpenses()}><Text style={styles.loadMoreText}>Load more expenses</Text></TouchableOpacity> : null}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>
                  {expenseSearch ? 'No expenses match your search.' : 'No expenses logged yet.'}
                </Text>
              </View>
            }
          />
        </View>
      ) : activeTab === 'balances' ? (
        <ScrollView contentContainerStyle={styles.listContent}>
          {/* Monthly Budget Card */}
          {mockGroup.monthlyBudget > 0 && (() => {
            const spent = mockGroup.monthlySpending || 0;
            const budget = mockGroup.monthlyBudget || 0;
            const percentage = budget > 0 ? (spent / budget) * 100 : 0;
            
            // Calculate progress bar color and alarm messages
            let barColor = THEME.accent;
            let message = '';
            
            if (percentage >= 100) {
              barColor = THEME.danger;
              message = '🚨 Monthly budget limit exceeded!';
            } else if (percentage >= 80) {
              barColor = THEME.warning;
              message = '⚠️ Approaching monthly budget limit!';
            }

            return (
              <View style={styles.budgetCardContainer}>
                <View style={styles.budgetHeaderRow}>
                  <Text style={styles.budgetCardTitle}>Monthly Budget Progress</Text>
                  <Text style={[styles.budgetTextHighlight, { color: barColor }]}>
                    {percentage.toFixed(0)}%
                  </Text>
                </View>
                
                <Text style={styles.budgetCardSpendingText}>
                  Spent: {formatDisplayMinor(spent, mockGroup.baseCurrency)} of {formatDisplayMinor(budget, mockGroup.baseCurrency)}
                </Text>
                
                <View style={styles.budgetBarBackground}>
                  <View
                    style={[
                      styles.budgetBarFill,
                      { width: `${Math.min(percentage, 100)}%`, backgroundColor: barColor }
                    ]}
                  />
                </View>

                {message ? (
                  <Text style={[styles.budgetWarningMessage, { color: barColor }]}>
                    {message}
                  </Text>
                ) : null}
              </View>
            );
          })()}

          {/* Net balances per member */}
          <Text style={styles.sectionTitle}>Member Balances</Text>
          <View style={styles.membersListContainer}>
            {(mockBalances.netBalances || []).map((nb: any) => (
              <View key={nb.userId} style={styles.memberItem}>
                <TouchableOpacity
                  style={styles.memberProfileTarget}
                  onPress={() => openMemberProfile({ id: nb.userId, name: nb.name })}
                  onLongPress={() => handleMemberLongPress({ id: nb.userId, name: nb.name })}
                  delayLongPress={350}
                >
                  <View style={[styles.memberAvatar, { backgroundColor: nb.balance >= 0 ? THEME.success : THEME.danger, opacity: 0.85 }]}>
                    <Text style={styles.memberAvatarText}>{(nb.name || 'U').substring(0, 2).toUpperCase()}</Text>
                  </View>
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{nb.name}</Text>
                    <Text style={{ color: THEME.textMuted, fontSize: 12 }}>
                      {nb.balance >= 0 ? 'Gets back' : 'Owes'}
                    </Text>
                  </View>
                </TouchableOpacity>
                <Text style={[styles.memberName, { color: nb.balance >= 0 ? THEME.success : THEME.danger }]}>
                  {nb.balance >= 0 ? '+' : '-'}{formatDisplayMinor(Math.abs(nb.balance), mockGroup.baseCurrency)}
                </Text>
                {nb.balance < 0 && nb.userId !== currentUser?.id && mockGroup.myNetBalance > 0 && (
                  <TouchableOpacity
                    style={styles.remindButton}
                    disabled={sendReminderMutation.isPending}
                    onPress={() => Alert.alert(
                      'Send payment reminder?',
                      `Send ${nb.name} a reminder for this group balance?`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Send reminder',
                          onPress: () => sendReminderMutation.mutate(
                            { toUserId: nb.userId },
                            {
                              onSuccess: () => Alert.alert('Reminder sent', `${nb.name} has been notified.`),
                              onError: (error: any) => Alert.alert('Could not send reminder', error.response?.data?.error || error.message),
                            },
                          ),
                        },
                      ],
                    )}
                  >
                    <Text style={styles.remindButtonText}>Remind</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>

          {settlementPlan?.suggestedTransfers?.length > 0 && (
            <View style={styles.settlementPlanCard}>
              <View style={styles.planHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingsTitle}>Recommended Settlement Plan</Text>
                  <Text style={styles.settingsSubtitle}>{settlementPlan.transferCount} payment{settlementPlan.transferCount === 1 ? '' : 's'} will bring every balance to zero.</Text>
                </View>
                <View style={styles.zeroBadge}><Text style={styles.zeroBadgeText}>→ ₹0</Text></View>
              </View>
              {settlementPlan.suggestedTransfers.map((transfer: any, index: number) => (
                <TouchableOpacity
                  key={`${transfer.fromUserId}-${transfer.toUserId}-${index}`}
                  style={styles.planTransfer}
                  onPress={() => router.push({
                    pathname: '/(settlement)/add',
                    params: {
                      groupId,
                      from: transfer.fromUserId,
                      fromName: transfer.fromName,
                      to: transfer.toUserId,
                      toName: transfer.toName,
                      amount: String(transfer.amount),
                      currency: transfer.currency,
                    },
                  })}
                >
                  <Text style={styles.planNames}>{transfer.fromName} → {transfer.toName}</Text>
                  <Text style={styles.planAmount}>{formatDisplayMinor(transfer.amount, transfer.currency)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Simplified Debts */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 2 }}>
            <Text style={styles.sectionTitle}>Simplified Debts</Text>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: '/(settlement)/history',
                  params: { groupId, groupName: mockGroup.name, currency: mockGroup.baseCurrency || 'INR' },
                })
              }
            >
              <Text style={{ color: THEME.accent, fontSize: 13, fontWeight: 'bold' }}>🧾 History</Text>
            </TouchableOpacity>
          </View>
          {mockBalances.simplifiedDebts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>Everything is fully settled! 🎉</Text>
            </View>
          ) : (
            mockBalances.simplifiedDebts.map((debt: any, index: number) => (
              <View key={index} style={styles.debtCard}>
                <View style={styles.debtHeader}>
                  <Text style={styles.debtUser}>{debt.fromName}</Text>
                  <Text style={styles.debtArrow}>owes</Text>
                  <Text style={styles.debtUser}>{debt.toName}</Text>
                </View>
                <View style={styles.debtActionRow}>
              <Text style={styles.debtAmount}>{formatDisplayMinor(debt.amount, mockGroup.baseCurrency)}</Text>
                  <TouchableOpacity
                    style={styles.settleButton}
                    onPress={() => {
                      const recipientMember = mockGroup.members?.find(
                        (m: any) => m.id === debt.to
                      );
                      const toUpiId = recipientMember?.upiId || '';
                      router.push({
                        pathname: '/(settlement)/add',
                        params: {
                          from: debt.from,
                          fromName: debt.fromName,
                          to: debt.to,
                          toName: debt.toName,
                          amount: debt.amount.toString(),
                          toUpiId,
                          groupId,
                          currency: mockGroup.baseCurrency || 'INR',
                        },
                      });
                    }}
                  >
                    <Text style={styles.settleButtonText}>Settle Up</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          {/* Group Analytics Section */}
          {mockGroup.expenses && mockGroup.expenses.length > 0 && (
            <View style={{ marginTop: 24, marginBottom: 12 }}>
              <Text style={styles.sectionTitle}>Group Analytics 📈</Text>

              {/* Category Breakdown Card */}
              <View style={styles.analyticsCard}>
                <Text style={styles.analyticsCardTitle}>Spending by Category</Text>
                {categoryAnalytics.map((item) => {
                  const CATEGORY_LABELS: Record<string, string> = {
                    dining: 'Food 🍔',
                    travel: 'Travel ✈️',
                    groceries: 'Groceries 🛒',
                    rent: 'Rent 🏠',
                    entertainment: 'Entertainment 🍿',
                    other: 'Other 📦',
                  };
                  const label = CATEGORY_LABELS[item.category] || item.category;
                  return (
                    <View key={item.category} style={styles.analyticsRow}>
                      <View style={styles.analyticsLabelRow}>
                        <Text style={styles.analyticsLabel}>{label}</Text>
                        <Text style={styles.analyticsValue}>
                          {formatDisplayMinor(item.amount, mockGroup.baseCurrency)} ({item.percentage.toFixed(0)}%)
                        </Text>
                      </View>
                      <View style={styles.progressBarBackground}>
                        <View
                          style={[
                            styles.progressBarFill,
                            { width: `${item.percentage}%`, backgroundColor: THEME.accent },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Contributor Breakdown Card */}
              <View style={[styles.analyticsCard, { marginTop: 12 }]}>
                <Text style={styles.analyticsCardTitle}>Paid Contributions</Text>
                {contributorAnalytics.map((item) => (
                  <View key={item.name} style={styles.analyticsRow}>
                    <View style={styles.analyticsLabelRow}>
                      <Text style={styles.analyticsLabel}>{item.name}</Text>
                      <Text style={styles.analyticsValue}>
                        {formatDisplayMinor(item.amount, mockGroup.baseCurrency)} ({item.percentage.toFixed(0)}%)
                      </Text>
                    </View>
                    <View style={styles.progressBarBackground}>
                      <View
                        style={[
                          styles.progressBarFill,
                          { width: `${item.percentage}%`, backgroundColor: THEME.primary },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      ) : (
        renderSettingsTab()
      )}

      {/* FAB — only on expenses tab */}
      {activeTab === 'expenses' && !mockGroup.isClosed && currentMember?.role !== 'viewer' && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push({ pathname: '/(expense)/add', params: { groupId } })}
        >
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}

      <Modal
        visible={!!roleMember}
        transparent
        animationType="fade"
        onRequestClose={() => !updateMemberRoleMutation.isPending && setRoleMember(null)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalBackdrop}
          onPress={() => !updateMemberRoleMutation.isPending && setRoleMember(null)}
        >
          <View style={styles.roleModal} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHandle} />
            <View style={styles.roleModalHeader}>
              <View style={styles.roleModalIcon}><Text style={styles.roleModalIconText}>👤</Text></View>
              <View style={styles.roleModalHeaderText}>
                <Text style={styles.roleModalEyebrow}>GROUP MEMBER</Text>
                <Text style={styles.roleModalTitle}>Role for {roleMember?.name}</Text>
              </View>
            </View>
            <Text style={styles.roleModalDescription}>
              Admins manage the group, members can add expenses, and view-only members cannot change financial data.
            </Text>
            {(['admin', 'member', 'viewer'] as const).map((role) => {
              const active = roleMember?.role === role;
              return (
                <TouchableOpacity
                  key={role}
                  style={[styles.roleOption, active && styles.roleOptionActive]}
                  disabled={updateMemberRoleMutation.isPending}
                  onPress={() => updateMemberRoleMutation.mutate(
                    { memberId: roleMember.id, role },
                    {
                      onSuccess: () => setRoleMember(null),
                      onError: (error: any) => Alert.alert('Role update failed', error.response?.data?.error || error.message),
                    },
                  )}
                >
                  <View style={[styles.roleOptionIcon, active && styles.roleOptionIconActive]}>
                    <Text style={styles.roleOptionIconText}>{role === 'admin' ? 'A' : role === 'member' ? 'M' : 'V'}</Text>
                  </View>
                  <View style={styles.roleOptionTextBlock}>
                    <Text style={[styles.roleOptionTitle, active && styles.roleOptionTitleActive]}>
                      {role === 'viewer' ? 'View only' : role.charAt(0).toUpperCase() + role.slice(1)}
                    </Text>
                    <Text style={styles.roleOptionDescription}>
                      {role === 'admin' ? 'Manage members and group settings' : role === 'member' ? 'Add and manage their expenses' : 'Read-only access to group data'}
                    </Text>
                  </View>
                  {active && <Text style={styles.roleSelectedMark}>✓</Text>}
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              style={styles.roleCancelButton}
              disabled={updateMemberRoleMutation.isPending}
              onPress={() => setRoleMember(null)}
            >
              <Text style={styles.roleCancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={permanentDeleteOpen}
        transparent
        animationType="fade"
        onRequestClose={() => !permanentDeleteGroupMutation.isPending && setPermanentDeleteOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.permanentDeleteModal}>
            <Text style={styles.permanentDeleteTitle}>Permanently delete group?</Text>
            <Text style={styles.permanentDeleteWarning}>
              This cannot be undone. All expenses, settlements, comments, invitations, members and activity for this group will be removed from the database.
            </Text>
            <Text style={styles.confirmationLabel}>
              Type <Text style={styles.confirmationName}>{mockGroup.name}</Text> to confirm
            </Text>
            <TextInput
              style={styles.confirmationInput}
              value={permanentDeleteConfirmation}
              onChangeText={setPermanentDeleteConfirmation}
              placeholder={mockGroup.name}
              placeholderTextColor={THEME.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!permanentDeleteGroupMutation.isPending}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                disabled={permanentDeleteGroupMutation.isPending}
                onPress={() => setPermanentDeleteOpen(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalDeleteButton,
                  permanentDeleteConfirmation !== mockGroup.name && styles.modalDeleteButtonDisabled,
                ]}
                disabled={permanentDeleteConfirmation !== mockGroup.name || permanentDeleteGroupMutation.isPending}
                onPress={() => permanentDeleteGroupMutation.mutate(permanentDeleteConfirmation, {
                  onSuccess: () => {
                    setPermanentDeleteOpen(false);
                    router.replace('/(tabs)/dashboard');
                    Alert.alert('Permanently deleted', 'The group and all related data have been erased.');
                  },
                  onError: (err: any) => {
                    Alert.alert('Deletion failed', err.response?.data?.error || err.message || 'Unable to permanently delete this group.');
                  },
                })}
              >
                {permanentDeleteGroupMutation.isPending
                  ? <ActivityIndicator color="#FFFFFF" size="small" />
                  : <Text style={styles.modalDeleteText}>Delete forever</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  loadingContainer: { flex: 1, backgroundColor: THEME.background, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: THEME.textMuted, marginTop: 12, fontSize: 16 },
  loadErrorTitle: { color: THEME.text, fontSize: 20, fontWeight: '800', marginBottom: 8 },
  loadErrorText: { color: THEME.textMuted, fontSize: 14, lineHeight: 20, textAlign: 'center', paddingHorizontal: 28 },
  retryButton: { minWidth: 140, minHeight: 44, marginTop: 20, borderRadius: 10, backgroundColor: THEME.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  retryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  backToGroupsButton: { paddingVertical: 12, paddingHorizontal: 18, marginTop: 4 },
  backToGroupsText: { color: THEME.accent, fontSize: 14, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  searchIcon: { fontSize: 16, marginRight: 8 },
  searchInput: {
    flex: 1,
    color: THEME.text,
    fontSize: 14,
    paddingVertical: 4,
  },
  headerBanner: {
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  groupCategory: { color: THEME.accent, fontSize: 12, fontWeight: 'bold', letterSpacing: 1.5 },
  groupName: { color: THEME.text, fontSize: 22, fontWeight: 'bold', marginVertical: 2 },
  statsRow: { flexDirection: 'row', marginTop: 8, justifyContent: 'space-between' },
  statBox: { flex: 1 },
  statLabel: { color: THEME.textMuted, fontSize: 12, marginBottom: 4 },
  statValue: { color: THEME.text, fontSize: 18, fontWeight: 'bold' },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    backgroundColor: THEME.card,
  },
  tabButton: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabButtonActive: { borderBottomWidth: 3, borderBottomColor: THEME.primary },
  tabText: { color: THEME.textMuted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: THEME.primary },
  listContent: { padding: 16 },
  expenseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: THEME.card,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 10,
    alignItems: 'center',
  },
  expenseLeft: { flexDirection: 'row', alignItems: 'center' },
  categoryCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: THEME.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  expenseTitle: { color: THEME.text, fontSize: 16, fontWeight: 'bold' },
  expenseMeta: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
  expenseRight: { alignItems: 'flex-end' },
  expenseAmount: { color: THEME.text, fontSize: 16, fontWeight: 'bold' },
  expenseSubtext: { color: THEME.textMuted, fontSize: 10, marginTop: 2 },
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyStateText: { color: THEME.textMuted, fontSize: 16 },
  sectionTitle: { color: THEME.text, fontSize: 18, fontWeight: 'bold', marginBottom: 12 },
  debtCard: {
    backgroundColor: THEME.card,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 10,
    padding: 16,
    marginBottom: 12,
  },
  debtHeader: { flexDirection: 'row', alignItems: 'center' },
  debtUser: { color: THEME.text, fontSize: 16, fontWeight: '600' },
  debtArrow: { color: THEME.textMuted, marginHorizontal: 8, fontSize: 14 },
  debtActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingTop: 12,
  },
  debtAmount: { color: THEME.accent, fontSize: 20, fontWeight: 'bold' },
  settleButton: { backgroundColor: THEME.primary, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 8 },
  settleButtonText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: THEME.primary,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 6,
  },
  fabText: { color: '#ffffff', fontSize: 32, fontWeight: 'bold', marginTop: -2 },

  // Settings tab styles
  settingsCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 0,
  },
  settingsRow: { flexDirection: 'row', alignItems: 'center' },
  settingsTitle: { color: THEME.text, fontSize: 14, fontWeight: '800' },
  settingsSubtitle: { color: THEME.textMuted, fontSize: 13, lineHeight: 18 },
  adminOnlyHint: { color: THEME.textMuted, fontSize: 12, marginTop: 8, fontStyle: 'italic' },

  membersListContainer: {
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 12,
    paddingBottom: 2,
    marginBottom: 20,
  },
  memberItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: THEME.border,
  },
  memberProfileTarget: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  memberAvatarText: { color: '#ffffff', fontWeight: 'bold', fontSize: 13 },
  memberInfo: { flex: 1 },
  memberName: { color: THEME.text, fontSize: 14, fontWeight: 'bold' },
  memberEmail: { color: THEME.textMuted, fontSize: 12, marginTop: 1 },
  invitationType: { color: THEME.accent, fontSize: 10, fontWeight: '700' },
  invitationMessagePreview: { color: THEME.textMuted, fontSize: 11, marginTop: 4, fontStyle: 'italic' },
  adminBadge: {
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderColor: THEME.primary,
    borderWidth: 0.5,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  adminBadgeText: { color: THEME.primary, fontSize: 10, fontWeight: 'bold' },
  removeMemberButton: {
    marginLeft: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.45)',
  },
  loadMoreText: { color: THEME.accent, fontSize: 12, fontWeight: '800', textAlign: 'center', paddingVertical: 14 },
  closedHeaderBadge: { alignSelf: 'flex-start', marginTop: 7, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden', backgroundColor: 'rgba(245,158,11,0.16)', color: THEME.warning, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  removeMemberButtonText: { color: THEME.danger, fontSize: 11, fontWeight: '700' },
  roleButton: {
    marginLeft: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.45)',
  },
  roleButtonText: { color: THEME.primary, fontSize: 11, fontWeight: '800' },
  remindButton: { marginLeft: 8, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 7, backgroundColor: 'rgba(20,184,166,0.12)', borderWidth: 1, borderColor: 'rgba(20,184,166,0.4)' },
  remindButtonText: { color: THEME.accent, fontSize: 10, fontWeight: '900' },
  recurringRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 11, marginTop: 10, borderTopWidth: 1, borderTopColor: THEME.border },
  settlementPlanCard: { marginTop: 18, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(20,184,166,0.4)', backgroundColor: 'rgba(20,184,166,0.07)' },
  planHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  zeroBadge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7, backgroundColor: 'rgba(34,197,94,0.14)' },
  zeroBadgeText: { color: THEME.success, fontSize: 11, fontWeight: '900' },
  planTransfer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: THEME.border },
  planNames: { flex: 1, color: THEME.text, fontSize: 12, fontWeight: '700' },
  planAmount: { color: THEME.accent, fontSize: 12, fontWeight: '900' },
  defaultSplitActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12 },
  defaultSplitButton: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: THEME.border },
  defaultSplitButtonActive: { borderColor: THEME.primary, backgroundColor: 'rgba(99,102,241,0.14)' },
  defaultSplitButtonText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  defaultSplitButtonTextActive: { color: THEME.primary },
  defaultSplitClear: { justifyContent: 'center', paddingHorizontal: 8 },
  defaultSplitClearText: { color: THEME.danger, fontSize: 11, fontWeight: '700' },
  permissionHint: { color: THEME.warning, fontSize: 10, marginTop: 8 },
  closeGroupButton: { minWidth: 78, alignItems: 'center', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 8, backgroundColor: THEME.warning },
  reopenGroupButton: { backgroundColor: THEME.primary },
  closeGroupButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },

  addMemberCard: {
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
    marginBottom: 24,
  },
  addMemberTitle: { color: THEME.text, fontSize: 14, fontWeight: 'bold', marginBottom: 10 },
  addMemberInputRow: { flexDirection: 'row' },
  addMemberInput: {
    flex: 1,
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 6,
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  invitationMessageInput: { marginTop: 10, minHeight: 70, textAlignVertical: 'top' },
  invitationMessageCount: { color: THEME.textMuted, fontSize: 10, textAlign: 'right', marginTop: 4 },
  addMemberBtn: {
    backgroundColor: THEME.accent,
    borderRadius: 6,
    marginLeft: 8,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  addMemberBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },

  // Pending invitations
  pendingCard: {
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.35)',
    padding: 14,
    marginBottom: 20,
  },
  pendingCardTitle: {
    color: THEME.primary,
    fontSize: 13,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: THEME.border,
  },
  cancelInviteBtn: {
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.4)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  cancelInviteBtnText: {
    color: THEME.danger,
    fontSize: 12,
    fontWeight: 'bold',
  },

  // Danger Zone
  dangerZoneCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    padding: 16,
    marginBottom: 40,
    marginTop: 20,
  },
  dangerZoneTitle: {
    color: THEME.danger,
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 16,
  },
  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  dangerTextContainer: {
    flex: 1,
    marginRight: 16,
  },
  dangerRowTitle: {
    color: THEME.text,
    fontSize: 15,
    fontWeight: 'bold',
  },
  dangerRowSubtitle: {
    color: THEME.textMuted,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  dangerActionOutlineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    backgroundColor: 'transparent',
    minWidth: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerActionOutlineBtnRed: {
    borderColor: 'rgba(239, 68, 68, 0.45)',
  },
  permanentDeleteButton: {
    borderColor: THEME.danger,
    backgroundColor: 'rgba(239,68,68,0.08)',
  },
  dangerActionOutlineBtnTextWarning: {
    color: THEME.warning,
    fontWeight: 'bold',
    fontSize: 13,
  },
  dangerActionOutlineBtnTextDanger: {
    color: THEME.danger,
    fontWeight: 'bold',
    fontSize: 13,
  },
  dangerDivider: {
    height: 1,
    backgroundColor: THEME.border,
    marginVertical: 12,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  roleModal: { borderRadius: 20, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, paddingHorizontal: 18, paddingTop: 9, paddingBottom: 16 },
  modalHandle: { width: 38, height: 4, alignSelf: 'center', borderRadius: 2, backgroundColor: THEME.border, marginBottom: 15 },
  roleModalHeader: { flexDirection: 'row', alignItems: 'center' },
  roleModalIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: 'rgba(99,102,241,0.16)', borderWidth: 1, borderColor: 'rgba(99,102,241,0.35)' },
  roleModalIconText: { fontSize: 19 },
  roleModalHeaderText: { flex: 1, minWidth: 0, marginLeft: 11 },
  roleModalEyebrow: { color: THEME.primary, fontSize: 9, fontWeight: '900', letterSpacing: 1.1 },
  roleModalTitle: { color: THEME.text, fontSize: 18, fontWeight: '900', marginTop: 2 },
  roleModalDescription: { color: THEME.textMuted, fontSize: 12, lineHeight: 18, marginTop: 12, marginBottom: 8 },
  roleOption: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.background },
  roleOptionActive: { borderColor: THEME.primary, backgroundColor: 'rgba(99,102,241,0.12)' },
  roleOptionIcon: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 10, marginRight: 10, backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border },
  roleOptionIconActive: { borderColor: THEME.primary, backgroundColor: 'rgba(99,102,241,0.2)' },
  roleOptionIconText: { color: THEME.text, fontSize: 11, fontWeight: '900' },
  roleOptionTextBlock: { flex: 1 },
  roleOptionTitle: { color: THEME.text, fontSize: 14, fontWeight: '800' },
  roleOptionTitleActive: { color: THEME.primary },
  roleOptionDescription: { color: THEME.textMuted, fontSize: 11, marginTop: 2 },
  roleSelectedMark: { color: THEME.primary, fontSize: 18, fontWeight: '900', marginLeft: 12 },
  roleCancelButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 14, borderRadius: 11, backgroundColor: THEME.background, borderWidth: 1, borderColor: THEME.border },
  roleCancelText: { color: THEME.textMuted, fontSize: 13, fontWeight: '800' },
  permanentDeleteModal: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.45)',
    backgroundColor: THEME.card,
    padding: 20,
  },
  permanentDeleteTitle: { color: THEME.text, fontSize: 20, fontWeight: '900' },
  permanentDeleteWarning: { color: THEME.textMuted, fontSize: 13, lineHeight: 19, marginTop: 8 },
  confirmationLabel: { color: THEME.text, fontSize: 13, marginTop: 18, marginBottom: 8 },
  confirmationName: { color: THEME.danger, fontWeight: '900' },
  confirmationInput: {
    minHeight: 46,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.background,
    color: THEME.text,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18 },
  modalCancelButton: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 9, borderWidth: 1, borderColor: THEME.border },
  modalCancelText: { color: THEME.textMuted, fontSize: 13, fontWeight: '800' },
  modalDeleteButton: { minWidth: 128, minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 9, backgroundColor: THEME.danger },
  modalDeleteButtonDisabled: { opacity: 0.4 },
  modalDeleteText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  analyticsCard: {
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
  },
  analyticsCardTitle: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  analyticsRow: {
    marginBottom: 12,
  },
  analyticsLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  analyticsLabel: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '600',
  },
  analyticsValue: {
    color: THEME.textMuted,
    fontSize: 12,
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: THEME.background,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 6,
    borderRadius: 3,
  },
  exportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  budgetSettingsInput: {
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 6,
    color: THEME.text,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 14,
    width: 90,
    marginRight: 8,
    textAlign: 'right',
  },
  budgetSaveBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  budgetSaveBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  budgetCardContainer: {
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
    marginBottom: 16,
  },
  budgetHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  budgetCardTitle: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: 'bold',
  },
  budgetTextHighlight: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  budgetCardSpendingText: {
    color: THEME.textMuted,
    fontSize: 12,
    marginBottom: 8,
  },
  budgetBarBackground: {
    height: 8,
    backgroundColor: THEME.background,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  budgetBarFill: {
    height: 8,
    borderRadius: 4,
  },
  budgetWarningMessage: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 4,
  },
});
