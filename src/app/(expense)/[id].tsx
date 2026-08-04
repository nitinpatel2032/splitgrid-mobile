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
  Image,
  Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { 
  useExpenseDetails, 
  useExpenseComments, 
  usePostComment, 
  useDeleteComment, 
  useEditComment,
  useDeleteExpense,
  useReactToComment
} from '../../hooks/useExpenses';
import { useAuthStore } from '../../store/authStore';
import { currencySymbol } from '../../utils/currency';
import { THEME } from '../../ui/theme';
import { api, authenticatedImageSource } from '../../services/api';

const REACTION_EMOJIS = [
  '👍', '👎', '❤️', '😍', '😂', '🤣',
  '😅', '😁', '😇', '😎', '🤔', '😮',
  '😢', '😭', '😡', '🤯', '😬', '😴',
  '🎉', '🥳', '🔥', '💯', '⭐', '🚀',
  '✅', '👀', '🙏', '🙌', '👏', '💪',
  '🤝', '🤷', '🤦', '💡', '💸', '🤑',
];

export default function ExpenseDetailsScreen() {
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

  const [newComment, setNewComment] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [reactionCommentId, setReactionCommentId] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [recurringPending, setRecurringPending] = useState(false);

  // Check if current user logged this expense
  const isCreator = expenseData 
    ? (expenseData.createdBy?._id || expenseData.createdBy?.id) === currentUserId 
    : false;

  // Fallback mocks if loading or server offline for sandbox testing
  const fallbackExpense = {
    id: expenseId,
    description: 'Airbnb deposit',
    amount: 80000,
    date: '2026-07-09',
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
    date: expenseData.date ? expenseData.date.split('T')[0] : 'Today',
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
    userId: c.userId?._id || c.userId?.id,
    userName: c.userId?.name || 'User',
    content: c.text,
    timestamp: c.createdAt ? new Date(c.createdAt).toLocaleDateString() : 'Just now',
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
          Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to update reaction');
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
              Alert.alert('Success', 'Expense deleted successfully!');
              router.back();
            },
            onError: (err: any) => {
              Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to delete expense');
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
      payers: expenseData.payers.map((payer: any) => ({ userId: payer.userId?._id || payer.userId, amountPaid: payer.amountPaid })),
      participants: expenseData.participants.map((participant: any) => ({ userId: participant.userId?._id || participant.userId, amountOwed: participant.amountOwed, splitDetail: participant.splitDetail })),
      splitMethod: expenseData.splitMethod,
      notes: expenseData.notes,
      frequency,
      nextRunAt: nextRunAt.toISOString(),
    }).then(() => Alert.alert('Recurring expense scheduled', 'You can pause or remove it from Group Settings.'))
      .catch((error) => Alert.alert('Could not schedule', error.response?.data?.error || error.message))
      .finally(() => setRecurringPending(false));
  };

  const handleMakeRecurring = () => Alert.alert('Make recurring', 'Choose how often a new copy should be created.', [
    { text: 'Weekly', onPress: () => scheduleRecurring('weekly') },
    { text: 'Every 2 weeks', onPress: () => scheduleRecurring('fortnightly') },
    { text: 'Monthly', onPress: () => scheduleRecurring('monthly') },
    { text: 'Yearly', onPress: () => scheduleRecurring('yearly') },
    { text: 'Cancel', style: 'cancel' },
  ]);

  const renderSplitItem = ({ item }: any) => {
    return (
      <View style={styles.splitRow}>
        <Text style={styles.splitUser}>{item.userName}</Text>
        <Text style={styles.splitVal}>{expenseCurrencySymbol}{(item.amount / 100).toFixed(2)}</Text>
      </View>
    );
  };

  const renderCommentItem = ({ item }: any) => {
    const isOwner = item.userId === currentUserId;
    const isEditing = editingCommentId === item.id;

    return (
      <View style={styles.commentCard}>
        <View style={styles.commentHeader}>
          <Text style={styles.commentUser}>{item.userName}</Text>
          <Text style={styles.commentTime}>{item.timestamp}</Text>
        </View>

        {isEditing ? (
          <View style={styles.editForm}>
            <TextInput
              style={styles.editInput}
              value={editingText}
              onChangeText={setEditingText}
              multiline
            />
            <View style={styles.editActionButtons}>
              <TouchableOpacity
                style={styles.editCancelBtn}
                onPress={() => setEditingCommentId(null)}
              >
                <Text style={styles.editCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.editSaveBtn}
                onPress={() => handleSaveEdit(item.id)}
              >
                <Text style={styles.editSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View>
            <Text style={styles.commentContent}>{item.content}</Text>
            
            {/* Reactions Display list */}
            <View style={styles.reactionsContainer}>
              {item.reactions?.map((react: any) => {
                const hasReacted = react.users?.some((uId: string) => uId === currentUserId);
                return (
                  <TouchableOpacity
                    key={react.emoji}
                    style={[
                      styles.reactionBadge,
                      hasReacted && styles.reactionBadgeActive
                    ]}
                    onPress={() => handleToggleReaction(item.id, react.emoji)}
                  >
                    <Text style={styles.reactionBadgeText}>
                      {react.emoji} {react.users?.length || 0}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={styles.addReactionBtn}
                onPress={() => handleShowEmojiPicker(item.id)}
              >
                <Text style={styles.addReactionBtnText}>+ React</Text>
              </TouchableOpacity>
            </View>

            {/* Show Edit/Delete triggers for comment authors */}
            {isOwner && (
              <View style={styles.ownerActionsRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => {
                    setEditingCommentId(item.id);
                    setEditingText(item.content);
                  }}
                >
                  <Text style={styles.actionBtnText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { marginLeft: 16 }]}
                  onPress={() => handleDeleteComment(item.id)}
                >
                  <Text style={[styles.actionBtnText, { color: THEME.danger }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  if (detailsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={THEME.accent} />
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
    <ScrollView style={styles.container}>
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
              style={styles.deleteExpenseBtn} 
              onPress={handleDeleteExpense}
              disabled={deleteExpenseMutation.isPending}
            >
              {deleteExpenseMutation.isPending ? (
                <ActivityIndicator color={THEME.danger} size="small" />
              ) : (
                <Text style={styles.deleteExpenseText}>Delete Expense</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
        {isCreator && expenseData?.groupId && (
          <TouchableOpacity style={styles.recurringButton} onPress={handleMakeRecurring} disabled={recurringPending}>
            {recurringPending ? <ActivityIndicator color={THEME.accent} size="small" /> : <Text style={styles.recurringButtonText}>Make recurring</Text>}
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

      {/* Discussion Board */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Comments</Text>
        <FlatList
          data={resolvedComments}
          keyExtractor={(item) => item.id}
          renderItem={renderCommentItem}
          scrollEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No comments yet. Start the conversation!</Text>
            </View>
          }
        />

        {/* Input */}
        <View style={styles.commentInputRow}>
          <TextInput
            style={styles.commentInput}
            placeholder="Type a comment..."
            placeholderTextColor={THEME.textMuted}
            value={newComment}
            onChangeText={setNewComment}
          />
          <TouchableOpacity style={styles.sendBtn} onPress={handlePostComment} disabled={postCommentMutation.isPending}>
            {postCommentMutation.isPending ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.sendBtnText}>Post</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {receiptOpen && resolvedExpense.receiptUrl ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setReceiptOpen(false)}>
          <View style={styles.receiptModalOverlay}>
            <View style={styles.receiptModalCard}>
              <Image source={authenticatedImageSource(resolvedExpense.receiptUrl)} style={styles.receiptModalImage} resizeMode="contain" />
              <TouchableOpacity style={styles.receiptCloseButton} onPress={() => setReceiptOpen(false)}><Text style={styles.receiptCloseText}>Close</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
      ) : null}

      <Modal
        visible={!!reactionCommentId}
        transparent
        animationType="fade"
        onRequestClose={() => setReactionCommentId(null)}
      >
        <TouchableOpacity
          style={styles.emojiModalOverlay}
          activeOpacity={1}
          onPress={() => setReactionCommentId(null)}
        >
          <View style={styles.emojiModalCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.emojiModalTitle}>React to comment</Text>
            <Text style={styles.emojiModalSubtitle}>Choose an emoji</Text>
            <View style={styles.emojiGrid}>
              {REACTION_EMOJIS.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  style={styles.emojiOption}
                  onPress={() => {
                    const commentId = reactionCommentId;
                    setReactionCommentId(null);
                    if (commentId) handleToggleReaction(commentId, emoji);
                  }}
                >
                  <Text style={styles.emojiOptionText}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.emojiCancelButton} onPress={() => setReactionCommentId(null)}>
              <Text style={styles.emojiCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  emojiModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  emojiModalCard: { width: '100%', maxWidth: 360, backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border, borderRadius: 16, padding: 18 },
  emojiModalTitle: { color: THEME.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  emojiModalSubtitle: { color: THEME.textMuted, fontSize: 12, textAlign: 'center', marginTop: 3, marginBottom: 14 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  emojiOption: { width: '14%', aspectRatio: 1, margin: '1.3%', borderRadius: 10, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.background, alignItems: 'center', justifyContent: 'center' },
  emojiOptionText: { fontSize: 22 },
  emojiCancelButton: { marginTop: 12, paddingVertical: 10, alignItems: 'center' },
  emojiCancelText: { color: THEME.textMuted, fontSize: 14, fontWeight: '700' },
  loadingContainer: {
    flex: 1,
    backgroundColor: THEME.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  loadingText: {
    color: THEME.textMuted,
    marginTop: 12,
    fontSize: 16,
  },
  banner: {
    backgroundColor: THEME.card,
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  description: {
    color: THEME.text,
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  amount: {
    color: THEME.accent,
    fontSize: 36,
    fontWeight: 'bold',
    marginVertical: 12,
  },
  meta: {
    color: THEME.textMuted,
    fontSize: 14,
    marginBottom: 12,
  },
  creatorActionsRow: {
    flexDirection: 'row',
    marginTop: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recurringButton: { marginTop: 10, alignSelf: 'center', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: THEME.accent, backgroundColor: 'rgba(20, 184, 166, 0.1)' },
  recurringButtonText: { color: THEME.accent, fontSize: 12, fontWeight: '800' },
  editExpenseBtn: {
    borderColor: THEME.primary,
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  editExpenseText: {
    color: THEME.primary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  deleteExpenseBtn: {
    borderColor: THEME.danger,
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 16,
    marginLeft: 12,
  },
  deleteExpenseText: {
    color: THEME.danger,
    fontSize: 12,
    fontWeight: 'bold',
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  sectionTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  splitUser: {
    color: THEME.text,
    fontSize: 15,
  },
  splitVal: {
    color: THEME.textMuted,
    fontSize: 15,
    fontWeight: '500',
  },
  commentCard: {
    backgroundColor: THEME.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 12,
    marginBottom: 10,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  commentUser: {
    color: THEME.accent,
    fontWeight: 'bold',
    fontSize: 13,
  },
  commentTime: {
    color: THEME.textMuted,
    fontSize: 11,
  },
  commentContent: {
    color: THEME.text,
    fontSize: 14,
    lineHeight: 18,
  },
  ownerActionsRow: {
    flexDirection: 'row',
    marginTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: THEME.border,
    paddingTop: 8,
    justifyContent: 'flex-end',
  },
  actionBtn: {
    paddingVertical: 2,
  },
  actionBtnText: {
    color: THEME.primary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  editForm: {
    marginTop: 4,
  },
  editInput: {
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 6,
    color: THEME.text,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  editActionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  editCancelBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 4,
    marginRight: 8,
  },
  editCancelText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: 'bold',
  },
  editSaveBtn: {
    backgroundColor: THEME.primary,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  editSaveText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  commentInputRow: {
    flexDirection: 'row',
    marginTop: 12,
  },
  commentInput: {
    flex: 1,
    backgroundColor: THEME.card,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sendBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 8,
    marginLeft: 8,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sendBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyStateText: {
    color: THEME.textMuted,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: THEME.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: THEME.danger,
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    color: THEME.textMuted,
    textAlign: 'center',
    marginBottom: 24,
  },
  backBtn: {
    backgroundColor: THEME.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  backBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  detailsReceiptCard: {
    backgroundColor: THEME.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 12,
    alignItems: 'center',
  },
  detailsReceiptImage: {
    width: '100%',
    height: 180,
    borderRadius: 8,
    backgroundColor: THEME.background,
    marginBottom: 10,
  },
  receiptThumbnail: { width: '100%', height: 100, marginBottom: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,184,166,0.1)' },
  receiptThumbnailIcon: { fontSize: 30 },
  receiptThumbnailText: { color: THEME.textMuted, fontSize: 11, marginTop: 6 },
  receiptModalOverlay: { flex: 1, padding: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.86)' },
  receiptModalCard: { width: '100%', maxWidth: 520, padding: 10, borderRadius: 14, backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border },
  receiptModalImage: { width: '100%', height: 560, maxHeight: '85%', borderRadius: 9, backgroundColor: THEME.background },
  receiptCloseButton: { alignSelf: 'center', marginTop: 10, paddingHorizontal: 24, paddingVertical: 9, borderRadius: 8, backgroundColor: THEME.primary },
  receiptCloseText: { color: '#FFFFFF', fontWeight: '800' },
  detailsReceiptBtn: {
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
    borderColor: 'rgba(20, 184, 166, 0.4)',
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  detailsReceiptBtnText: {
    color: THEME.accent,
    fontSize: 12,
    fontWeight: 'bold',
  },
  reactionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    alignItems: 'center',
  },
  reactionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 6,
    marginBottom: 6,
  },
  reactionBadgeActive: {
    borderColor: THEME.accent,
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
  },
  reactionBadgeText: {
    color: THEME.text,
    fontSize: 11,
    fontWeight: 'bold',
  },
  addReactionBtn: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    borderColor: 'rgba(99, 102, 241, 0.3)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 6,
  },
  addReactionBtnText: {
    color: THEME.primary,
    fontSize: 11,
    fontWeight: 'bold',
  },
});
