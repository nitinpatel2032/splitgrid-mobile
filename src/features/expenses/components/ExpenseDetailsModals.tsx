import React from 'react';
import { Image, Modal, Text, TouchableOpacity, View } from 'react-native';
import { authenticatedImageSource } from '../../../services/api';
import { createStyles } from '../screens/[id].styles';
import { useThemedStyles } from '../../../ui/theme';

interface ExpenseDetailsModalsModel {
  receiptOpen: boolean;
  resolvedExpense: { receiptUrl?: string };
  setReceiptOpen: (visible: boolean) => void;
  reactionCommentId: string | null;
  setReactionCommentId: (id: string | null) => void;
  handleToggleReaction: (commentId: string, emoji: string) => void;
  reactionEmojis: readonly string[];
  recurringOpen: boolean;
  setRecurringOpen: (visible: boolean) => void;
  recurringPending: boolean;
  scheduleRecurring: (frequency: 'weekly' | 'fortnightly' | 'monthly' | 'yearly') => void;
}

export function ExpenseDetailsModals({ model }: { model: ExpenseDetailsModalsModel }) {
  const styles = useThemedStyles(createStyles);
  const { receiptOpen, resolvedExpense, setReceiptOpen, reactionCommentId, setReactionCommentId, handleToggleReaction, reactionEmojis, recurringOpen, setRecurringOpen, recurringPending, scheduleRecurring } = model;
  return (
    <>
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
      <Modal visible={!!reactionCommentId} transparent animationType="fade" onRequestClose={() => setReactionCommentId(null)}>
        <TouchableOpacity style={styles.emojiModalOverlay} activeOpacity={1} onPress={() => setReactionCommentId(null)}>
          <View style={styles.emojiModalCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.emojiModalTitle}>React to comment</Text>
            <Text style={styles.emojiModalSubtitle}>Choose an emoji</Text>
            <View style={styles.emojiGrid}>
              {reactionEmojis.map((emoji: string) => (
                <TouchableOpacity key={emoji} style={styles.emojiOption} onPress={() => {
                  const commentId = reactionCommentId;
                  setReactionCommentId(null);
                  if (commentId) handleToggleReaction(commentId, emoji);
                }}><Text style={styles.emojiOptionText}>{emoji}</Text></TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.emojiCancelButton} onPress={() => setReactionCommentId(null)}><Text style={styles.emojiCancelText}>Cancel</Text></TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
      <Modal visible={recurringOpen} transparent animationType="fade" onRequestClose={() => !recurringPending && setRecurringOpen(false)}>
        <TouchableOpacity style={styles.emojiModalOverlay} activeOpacity={1} onPress={() => !recurringPending && setRecurringOpen(false)}>
          <View style={styles.emojiModalCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.emojiModalTitle}>Make recurring</Text>
            <Text style={styles.emojiModalSubtitle}>Choose how often a new copy should be created</Text>
            {([['weekly', 'Weekly', 'Every 7 days'], ['fortnightly', 'Every 2 weeks', 'Every 14 days'], ['monthly', 'Monthly', 'On this date each month'], ['yearly', 'Yearly', 'Once every year']] as const).map(([frequency, label, hint]) => (
              <TouchableOpacity key={frequency} style={styles.recurringModalOption} disabled={recurringPending} onPress={() => { setRecurringOpen(false); scheduleRecurring(frequency); }}>
                <View style={{ flex: 1 }}><Text style={styles.recurringModalOptionTitle}>{label}</Text><Text style={styles.recurringModalOptionHint}>{hint}</Text></View>
                <Text style={styles.recurringModalArrow}>›</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.emojiCancelButton} disabled={recurringPending} onPress={() => setRecurringOpen(false)}><Text style={styles.emojiCancelText}>Cancel</Text></TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}
