import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useDeleteSettlement, useSettlementHistory } from '../../hooks/useExpenses';
import { useAuthStore } from '../../store/authStore';
import { currencySymbol } from '../../utils/currency';
import { THEME } from '../../ui/theme';

const METHOD_ICON: Record<string, string> = {
  cash: '💵',
  upi: '📱',
  bank_transfer: '🏦',
};

const METHOD_LABEL: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank_transfer: 'Bank Transfer',
};

export default function SettlementHistoryScreen() {
  const params = useLocalSearchParams();
  const groupId = params.groupId as string | undefined;
  const groupCurrency = (params.currency as string) || 'INR';
  const groupCurrencySymbol = currencySymbol(groupCurrency);

  const currentUser = useAuthStore((state) => state.user);
  const { data: settlements, isLoading, refetch } = useSettlementHistory(groupId);
  const deleteSettlement = useDeleteSettlement(groupId);

  const renderItem = ({ item }: any) => {
    const isISent = item.sender.email === currentUser?.email || item.sender.id === currentUser?.id;
    const counterparty = isISent ? item.receiver : item.sender;
    const formattedDate = new Date(item.date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          {/* Avatar */}
          <View style={[styles.avatar, { backgroundColor: isISent ? THEME.danger : THEME.success }]}>
            <Text style={styles.avatarText}>
              {(counterparty.name || counterparty.email).substring(0, 2).toUpperCase()}
            </Text>
          </View>

          {/* Middle info */}
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>
              {isISent ? `You paid ${counterparty.name}` : `${counterparty.name} paid you`}
            </Text>
            <View style={styles.metaRow}>
              <Text style={styles.methodBadge}>
                {METHOD_ICON[item.paymentMethod] || '💸'} {METHOD_LABEL[item.paymentMethod] || item.paymentMethod}
              </Text>
              <Text style={styles.dateText}>{formattedDate}</Text>
            </View>
            {item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}
          </View>

          {/* Amount */}
          <Text style={[styles.amount, { color: isISent ? THEME.danger : THEME.success }]}>
            {isISent ? '-' : '+'}{currencySymbol(item.currency)}{(item.amount / 100).toFixed(2)}
          </Text>
        </View>

        {/* Status chip */}
        <View style={styles.statusRow}>
          <View style={styles.statusChip}>
            <Text style={styles.statusChipText}>✓ {item.status.toUpperCase()}</Text>
          </View>
          <Text style={styles.currencyText}>{item.currency}</Text>
        </View>
        {item.canDelete && (
          <TouchableOpacity
            style={styles.deleteButton}
            disabled={deleteSettlement.isPending}
            onPress={() => Alert.alert(
              'Delete settlement?',
              'Balances will be recalculated. You can restore it later from Activity.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => deleteSettlement.mutate(item.id, {
                    onError: (error: any) => Alert.alert('Delete failed', error.response?.data?.error || error.message),
                  }),
                },
              ],
            )}
          >
            <Text style={styles.deleteButtonText}>Delete settlement</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.accent} />
          <Text style={styles.loadingText}>Loading history...</Text>
        </View>
      ) : (
        <FlatList
          data={settlements || []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onRefresh={refetch}
          refreshing={isLoading}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🧾</Text>
              <Text style={styles.emptyTitle}>No settlements yet</Text>
              <Text style={styles.emptySubtitle}>
                Settlements will appear here once group members start settling debts.
              </Text>
            </View>
          }
          ListHeaderComponent={
            settlements && settlements.length > 0 ? (
              <View style={styles.summaryBar}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Payments</Text>
                  <Text style={[styles.summaryVal, { color: THEME.danger }]}>
                    -{groupCurrencySymbol}{(
                      settlements
                        .filter((s) => s.sender.email === currentUser?.email || s.sender.id === currentUser?.id)
                        .reduce((acc, s) => acc + s.amount, 0) / 100
                    ).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Received</Text>
                  <Text style={[styles.summaryVal, { color: THEME.success }]}>
                    +{groupCurrencySymbol}{(
                      settlements
                        .filter((s) => s.receiver.email === currentUser?.email || s.receiver.id === currentUser?.id)
                        .reduce((acc, s) => acc + s.amount, 0) / 100
                    ).toFixed(2)}
                  </Text>
                </View>
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: THEME.textMuted, marginTop: 12, fontSize: 15 },
  listContent: { padding: 16, paddingBottom: 32 },
  summaryBar: {
    flexDirection: 'row',
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    marginBottom: 16,
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryLabel: { color: THEME.textMuted, fontSize: 12, marginBottom: 4 },
  summaryVal: { fontSize: 18, fontWeight: 'bold' },
  summaryDivider: { width: 1, backgroundColor: THEME.border, marginHorizontal: 12 },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  cardInfo: { flex: 1 },
  cardTitle: { color: THEME.text, fontSize: 14, fontWeight: '600', marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  methodBadge: { color: THEME.textMuted, fontSize: 12 },
  dateText: { color: THEME.textMuted, fontSize: 11 },
  notes: { color: THEME.textMuted, fontSize: 12, marginTop: 4, fontStyle: 'italic' },
  amount: { fontSize: 16, fontWeight: 'bold' },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  statusChip: {
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusChipText: { color: THEME.success, fontSize: 10, fontWeight: 'bold' },
  currencyText: { color: THEME.textMuted, fontSize: 11 },
  deleteButton: { alignSelf: 'flex-end', paddingTop: 10, paddingHorizontal: 2 },
  deleteButtonText: { color: THEME.danger, fontSize: 12, fontWeight: '700' },
  emptyState: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { color: THEME.text, fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  emptySubtitle: { color: THEME.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
