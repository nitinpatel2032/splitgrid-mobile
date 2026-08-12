import { formatDateTime } from '../../../utils/dateTime';
import { formatMoney } from '../../../utils/currency';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  getQueuedExpenses,
  QueuedExpense,
  removeQueuedExpense,
  retryQueuedExpense,
  syncQueuedExpenses,
} from '../../../services/offlineExpenseQueue';

import { createStyles } from './offline-queue.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { ScreenHeader } from '../../../ui/ScreenHeader';

export default function OfflineQueueScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [items, setItems] = useState<QueuedExpense[]>([]);
  const [syncing, setSyncing] = useState(false);
  const load = useCallback(async () => setItems(await getQueuedExpenses()), []);
  useEffect(() => { void load(); }, [load]);
  const sync = async () => {
    setSyncing(true);
    try {
      await syncQueuedExpenses();
      await load();
    } finally {
      setSyncing(false);
    }
  };
  return (
    <View style={styles.container}>
      <ScreenHeader title="Offline Expenses" subtitle={`${items.length} waiting to synchronize`} right={(
        <TouchableOpacity style={styles.syncButton} onPress={sync} disabled={syncing || !items.length}>
          {syncing ? <ActivityIndicator color={theme.white} size="small" /> : <Text style={styles.syncText}>Sync now</Text>}
        </TouchableOpacity>
      )} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={[styles.item, item.needsReview && styles.reviewItem]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{item.payload.description || 'Expense'}</Text>
              <Text style={styles.itemMeta}>{formatMoney((item.payload.totalAmount || 0) / 100, item.payload.currency)} - queued {formatDateTime(item.queuedAt)}</Text>
              <Text style={[styles.itemMeta, { color: item.needsReview ? theme.warning : theme.primary }]}>{item.needsReview ? 'Needs review before syncing' : item.attempts ? 'Waiting to retry - ' + item.attempts + ' attempt' + (item.attempts === 1 ? '' : 's') : 'Waiting for connection'}</Text>
              {item.lastError && <Text style={styles.error}>{item.lastError}</Text>}
            </View>
            {item.needsReview && (
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Retry ${String(item.payload.description || 'offline expense')}`} style={styles.retry} onPress={async () => { await retryQueuedExpense(item.id); await load(); }}>
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Discard ${String(item.payload.description || 'offline expense')}`}
              style={styles.remove}
              onPress={() => Alert.alert('Discard offline expense?', 'This unsynced entry will be removed from this device.', [
                { text: 'Keep', style: 'cancel' },
                { text: 'Discard', style: 'destructive', onPress: async () => { await removeQueuedExpense(item.id); await load(); } },
              ])}
            >
              <Ionicons name="close" size={19} color={theme.danger} />
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyTitle}>Everything is synchronized</Text><Text style={styles.emptyText}>Offline expenses will appear here until the server confirms them.</Text></View>}
      />
    </View>
  );
}
