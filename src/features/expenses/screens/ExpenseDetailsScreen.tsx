import { formatDateTime } from '../../../utils/dateTime';
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  useExpenseDetails,
  useExpenseComments,
  usePostComment,
  useDeleteComment,
  useEditComment,
  useDeleteExpense,
  useRestoreExpense,
  useReactToComment
} from '../../../hooks/useExpenses';
import { useAuthStore } from '../../../store/authStore';
import { currencySymbol } from '../../../utils/currency';

import { api } from '../../../services/api';
import { createStyles } from './[id].styles';
import { ExpenseCommentsSection } from '../components/ExpenseCommentsSection';
import { ExpenseDetailsModals } from '../components/ExpenseDetailsModals';
import { getApiErrorMessage } from '../../../utils/apiError';
import { getEntityId } from '../../../utils/entityId';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

const REACTION_EMOJIS = [
  '👍', '👎', '❤️', '😍', '😂', '🤣',
  '😅', '😁', '😇', '😎', '🤔', '😮',
  '😢', '😭', '😡', '🤯', '😬', '😴',
  '🎉', '🥳', '🔥', '💯', '⭐', '🚀',
  '✅', '👀', '🙏', '🙌', '👏', '💪',
  '🤝', '🤷', '🤦', '💡', '💸', '🤑',
];

export default function ExpenseDetailsScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams();
  const router = useRouter();

  const expenseId = (params.id as string) || 'mock-expense-id';

  // Get authenticated user ID to check ownership
  const currentUser = useAuthStore((state) => state.user);
  const currentUserId = currentUser?.id;

  // Fetch real details, comments, and action mutations
  const { data: expenseData, isLoading: detailsLoading } = useExpenseDetails(expenseId);
  const { data: serverComments } = useExpenseComments(expenseId);
  const postCommentMutation = usePostComment(expenseId);
  const deleteCommentMutation = useDeleteComment(expenseId);
  const editCommentMutation = useEditComment(expenseId);
  const reactCommentMutation = useReactToComment(expenseId);
  const deleteExpenseMutation = useDeleteExpense(expenseData?.groupId || '');
  const restoreExpenseMutation = useRestoreExpense();

  const [newComment, setNewComment] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [reactionCommentId, setReactionCommentId] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [recurringPending, setRecurringPending] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);

  // Check if current user logged this expense
  const isCreator = expenseData
    ? getEntityId(expenseData.createdBy) === currentUserId
    : false;

  // Fallback mocks if loading or server offline for sandbox testing
  const fallbackExpense = {
    id: expenseId,
    description: 'Airbnb deposit',
    amount: 80000,
    date: formatDateTime('2026-07-09'),
    payerName: 'Nitin (You)',
    splits: [
      { userName: 'Nitin (You)', amount: 20000 },
      { userName: 'Aarav Sharma', amount: 20000 },
      { userName: 'Priya Patel', amount: 20000 },
      { userName: 'Rohan Sen', amount: 20000 },
    ],
  };

  const resolvedExpense = expenseData ? {
    id: expenseData._id,
    description: expenseData.description,
    amount: expenseData.totalAmount,
    date: expenseData.date ? formatDateTime(expenseData.date) : 'Today',
    payerName: expenseData.payers?.map((p: any) => p.userId?.name || 'Someone').join(', ') || 'Nitin (You)',
    splits: expenseData.participants?.map((p: any) => ({
      userName: p.userId?.name || 'Someone',
      amount: p.amountOwed || 0,
    })) || [],
    receiptUrl: expenseData.receiptUrl,
    currency: expenseData.currency || 'INR',
  } : {
    ...fallbackExpense,
    receiptUrl: undefined,
    currency: 'INR',
  };
  const expenseCurrencySymbol = currencySymbol(resolvedExpense.currency);

  const resolvedComments = serverComments?.map((c: any) => ({
    id: c._id,
    userId: getEntityId(c.userId),
    userName: c.userId?.name || 'User',
    content: c.text,
    timestamp: c.createdAt ? formatDateTime(c.createdAt) : 'Just now',
    reactions: c.reactions || [],
  })) || [
    { id: 'c1', userId: 'mock-u2', userName: 'Aarav Sharma', content: 'Got the keys! Looks great.', timestamp: '2026-07-09 18:30', reactions: [] },
    { id: 'c2', userId: 'mock-u3', userName: 'Priya Patel', content: 'Thanks for paying Nitin!', timestamp: '2026-07-09 19:15', reactions: [] },
  ];

  const handlePostComment = () => {
    if (!newComment.trim()) return;

    postCommentMutation.mutate(newComment.trim(), {
      onSuccess: () => {
        setNewComment('');
      },
      onError: (err: any) => {
        Alert.alert('Error', err.message || 'Failed to post comment');
      },
    });
  };

  const handleDeleteComment = (commentId: string) => {
    Alert.alert('Delete Comment', 'Are you sure you want to delete this comment?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteCommentMutation.mutate(commentId, {
            onError: (err: any) => {
              Alert.alert('Error', err.message || 'Failed to delete comment');
            },
          });
        },
      },
    ]);
  };

  const handleToggleReaction = (commentId: string, emoji: string) => {
    reactCommentMutation.mutate(
      { commentId, emoji },
      {
        onError: (err: any) => {
          Alert.alert('Error', getApiErrorMessage(err, 'Failed to update reaction'));
        },
      }
    );
  };

  const handleShowEmojiPicker = (commentId: string) => {
    setReactionCommentId(commentId);
  };

  const handleSaveEdit = (commentId: string) => {
    if (!editingText.trim()) return;

    editCommentMutation.mutate(
      { commentId, text: editingText.trim() },
      {
        onSuccess: () => {
          setEditingCommentId(null);
          setEditingText('');
        },
        onError: (err: any) => {
          Alert.alert('Error', err.message || 'Failed to update comment');
        },
      }
    );
  };

  const handleDeleteExpense = () => {
    Alert.alert('Delete Expense', 'Are you sure you want to delete this expense? This will restore balances.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteExpenseMutation.mutate(expenseId, {
            onSuccess: () => {
              Alert.alert('Expense deleted', 'Balances were updated. You can restore this expense now or later from Activity.', [
                { text: 'Done', onPress: () => router.back() },
                {
                  text: 'Undo',
                  onPress: () => restoreExpenseMutation.mutate(expenseId, {
                    onSuccess: () => router.back(),
                    onError: (error: any) => Alert.alert('Could not restore', getApiErrorMessage(error, 'Use Activity to try again.')),
                  }),
                },
              ]);
            },
            onError: (err: any) => {
              Alert.alert('Error', getApiErrorMessage(err, 'Failed to delete expense'));
            },
          });
        },
      },
    ]);
  };

  const scheduleRecurring = (frequency: 'weekly' | 'fortnightly' | 'monthly' | 'yearly') => {
    if (!expenseData?.groupId) return;
    const nextRunAt = new Date();
    if (frequency === 'weekly') nextRunAt.setDate(nextRunAt.getDate() + 7);
    if (frequency === 'fortnightly') nextRunAt.setDate(nextRunAt.getDate() + 14);
    if (frequency === 'monthly') nextRunAt.setMonth(nextRunAt.getMonth() + 1);
    if (frequency === 'yearly') nextRunAt.setFullYear(nextRunAt.getFullYear() + 1);
    setRecurringPending(true);
    api.post('/expenses/recurring', {
      groupId: expenseData.groupId,
      description: expenseData.description,
      totalAmount: expenseData.totalAmount,
      currency: expenseData.currency,
      category: expenseData.category,
      payers: expenseData.payers.map((payer: any) => ({ userId: getEntityId(payer.userId), amountPaid: payer.amountPaid })),
      participants: expenseData.participants.map((participant: any) => ({ userId: getEntityId(participant.userId), amountOwed: participant.amountOwed, splitDetail: participant.splitDetail })),
      splitMethod: expenseData.splitMethod,
      notes: expenseData.notes,
      frequency,
      nextRunAt: nextRunAt.toISOString(),
    }).then(() => Alert.alert('Recurring expense scheduled', 'You can pause or remove it from Group Settings.'))
      .catch((error) => Alert.alert('Could not schedule', getApiErrorMessage(error, 'Unable to schedule recurring expense')))
      .finally(() => setRecurringPending(false));
  };

  const handleMakeRecurring = () => setRecurringOpen(true);

  const renderSplitItem = ({ item }: any) => {
    return (
      <View style={styles.splitRow}>
        <Text style={styles.splitUser}>{item.userName}</Text>
        <Text style={styles.splitVal}>{expenseCurrencySymbol}{(item.amount / 100).toFixed(2)}</Text>
      </View>
    );
  };



  const commentsModel = { currentUserId, editingCommentId, editingText, setEditingText, setEditingCommentId, handleSaveEdit, handleToggleReaction, handleShowEmojiPicker, handleDeleteComment, resolvedComments, newComment, setNewComment, handlePostComment, postCommentMutation };
  const modalsModel = { receiptOpen, resolvedExpense, setReceiptOpen, reactionCommentId, setReactionCommentId, handleToggleReaction, reactionEmojis: REACTION_EMOJIS, recurringOpen, setRecurringOpen, recurringPending, scheduleRecurring };

  if (detailsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.accent} />
        <Text style={styles.loadingText}>Loading transaction breakdown...</Text>
      </View>
    );
  }

  // If the backend request failed, render the exact error message
  const detailsError = expenseData === undefined && !detailsLoading;
  if (detailsError && !expenseId.startsWith('mock-')) {
    const errorMsg = (expenseData as any)?.error || 'Unable to retrieve expense details from the database.';
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>❌ Database Fetch Error</Text>
        <Text style={styles.errorSubtext}>{errorMsg}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      {/* Banner */}
      <View style={styles.banner}>
        <Text style={styles.description}>{resolvedExpense.description}</Text>
        <Text style={styles.amount}>{expenseCurrencySymbol}{(resolvedExpense.amount / 100).toFixed(2)}</Text>
        <Text style={styles.meta}>
          Paid by {resolvedExpense.payerName} on {resolvedExpense.date}
        </Text>

        {/* Edit / Delete Expense action buttons for creator only */}
        {isCreator && (
          <View style={styles.creatorActionsRow}>
            <TouchableOpacity
              style={styles.editExpenseBtn}
              onPress={() => router.push({ pathname: '/(expense)/add', params: { expenseId } })}
            >
              <Text style={styles.editExpenseText}>Edit Expense</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.editExpenseBtn}
              onPress={() => router.push({ pathname: '/(expense)/add', params: { duplicateExpenseId: expenseId } })}
            >
              <Text style={styles.editExpenseText}>Duplicate</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteExpenseBtn}
              onPress={handleDeleteExpense}
              disabled={deleteExpenseMutation.isPending}
            >
              {deleteExpenseMutation.isPending ? (
                <ActivityIndicator color={theme.danger} size="small" />
              ) : (
                <Text style={styles.deleteExpenseText}>Delete Expense</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
        {isCreator && expenseData?.groupId && (
          <TouchableOpacity style={styles.recurringButton} onPress={handleMakeRecurring} disabled={recurringPending}>
            {recurringPending ? <ActivityIndicator color={theme.accent} size="small" /> : <Text style={styles.recurringButtonText}>Make recurring</Text>}
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Split Breakdown</Text>
        <FlatList
          data={resolvedExpense.splits}
          keyExtractor={(item, idx) => idx.toString()}
          renderItem={renderSplitItem}
          scrollEnabled={false}
        />
      </View>

      {/* Receipt Attachment Preview inside Details */}
      {resolvedExpense.receiptUrl ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Attached Receipt</Text>
          <View style={styles.detailsReceiptCard}>
            <View style={styles.receiptThumbnail}><Text style={styles.receiptThumbnailIcon}>🧾</Text><Text style={styles.receiptThumbnailText}>Tap below to load the full receipt</Text></View>
            <TouchableOpacity
              style={styles.detailsReceiptBtn}
              onPress={() => setReceiptOpen(true)}
            >
              <Text style={styles.detailsReceiptBtnText}>Open full receipt</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <ExpenseCommentsSection model={commentsModel} />

      <ExpenseDetailsModals model={modalsModel} />
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
