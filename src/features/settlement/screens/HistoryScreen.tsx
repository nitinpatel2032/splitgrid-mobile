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
import { useDeleteSettlement, useSettlementHistory } from '../../../hooks/useExpenses';
import { useAuthStore } from '../../../store/authStore';
import { currencySymbol } from '../../../utils/currency';

import { createStyles } from './history.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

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
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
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
          <View style={[styles.avatar, { backgroundColor: isISent ? theme.danger : theme.success }]}>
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
          <Text style={[styles.amount, { color: isISent ? theme.danger : theme.success }]}>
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
          <ActivityIndicator size="large" color={theme.accent} />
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
                  <Text style={[styles.summaryVal, { color: theme.danger }]}>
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
                  <Text style={[styles.summaryVal, { color: theme.success }]}>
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
