import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSettlementHistory } from '../../hooks/useExpenses';
import { useAuthStore } from '../../store/authStore';

const THEME = {
  background: '#0F0F1A',
  card: '#171725',
  border: '#292942',
  primary: '#6366F1',
  accent: '#14B8A6',
  text: '#F3F4F6',
  textMuted: '#9CA3AF',
  success: '#10B981',
  danger: '#EF4444',
  warning: '#F59E0B',
};

const METHOD_ICON: Record<string, string> = {
  cash: '💵',
  upi: '📲',
  bank_transfer: '🏦',
};

const METHOD_LABEL: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank_transfer: 'Bank Transfer',
};

export default function SettlementHistoryScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const groupId = params.groupId as string | undefined;
  const groupName = params.groupName as string | undefined;

  const currentUser = useAuthStore((state) => state.user);
  const { data: settlements, isLoading, refetch } = useSettlementHistory(groupId);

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
            {isISent ? '-' : '+'}₹{(item.amount / 100).toFixed(2)}
          </Text>
        </View>

        {/* Status chip */}
        <View style={styles.statusRow}>
          <View style={styles.statusChip}>
            <Text style={styles.statusChipText}>✓ {item.status.toUpperCase()}</Text>
          </View>
          <Text style={styles.currencyText}>{item.currency}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Settlement History</Text>
          {groupName && <Text style={styles.headerSub}>{groupName}</Text>}
        </View>
        <View style={{ width: 36 }} />
      </View>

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
                    -₹{(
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
                    +₹{(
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 52,
    paddingBottom: 16,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtnText: { color: THEME.accent, fontSize: 22, fontWeight: 'bold' },
  headerTitle: { color: THEME.text, fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  headerSub: { color: THEME.textMuted, fontSize: 12, textAlign: 'center', marginTop: 2 },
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
  emptyState: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { color: THEME.text, fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  emptySubtitle: { color: THEME.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
