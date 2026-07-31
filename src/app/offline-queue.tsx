import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  getQueuedExpenses,
  QueuedExpense,
  removeQueuedExpense,
  retryQueuedExpense,
  syncQueuedExpenses,
} from '../services/offlineExpenseQueue';
import { THEME } from '../ui/theme';

export default function OfflineQueueScreen() {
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
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Text style={styles.back}>‹</Text></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.title}>Offline Expenses</Text><Text style={styles.subtitle}>{items.length} waiting to synchronize</Text></View>
        <TouchableOpacity style={styles.syncButton} onPress={sync} disabled={syncing || !items.length}>
          {syncing ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.syncText}>Sync now</Text>}
        </TouchableOpacity>
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={[styles.item, item.needsReview && styles.reviewItem]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{item.payload.description || 'Expense'}</Text>
              <Text style={styles.itemMeta}>{item.payload.currency} {((item.payload.totalAmount || 0) / 100).toFixed(2)} • queued {new Date(item.queuedAt).toLocaleString('en-IN')}</Text>
              {item.lastError && <Text style={styles.error}>{item.lastError}</Text>}
            </View>
            {item.needsReview && (
              <TouchableOpacity style={styles.retry} onPress={async () => { await retryQueuedExpense(item.id); await load(); }}>
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.remove}
              onPress={() => Alert.alert('Discard offline expense?', 'This unsynced entry will be removed from this device.', [
                { text: 'Keep', style: 'cancel' },
                { text: 'Discard', style: 'destructive', onPress: async () => { await removeQueuedExpense(item.id); await load(); } },
              ])}
            >
              <Text style={styles.removeText}>×</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyTitle}>Everything is synchronized</Text><Text style={styles.emptyText}>Offline expenses will appear here until the server confirms them.</Text></View>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 48, paddingHorizontal: 15, paddingBottom: 13, backgroundColor: THEME.card },
  back: { color: THEME.text, fontSize: 36, lineHeight: 36 },
  title: { color: THEME.text, fontSize: 19, fontWeight: '900' },
  subtitle: { color: THEME.textMuted, fontSize: 10 },
  syncButton: { minWidth: 75, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: THEME.primary },
  syncText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  list: { padding: 14, paddingBottom: 30 },
  item: { flexDirection: 'row', alignItems: 'center', padding: 13, marginBottom: 9, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  reviewItem: { borderColor: 'rgba(239,68,68,0.5)' },
  itemTitle: { color: THEME.text, fontSize: 13, fontWeight: '800' },
  itemMeta: { color: THEME.textMuted, fontSize: 10, marginTop: 4 },
  error: { color: THEME.danger, fontSize: 10, lineHeight: 15, marginTop: 5 },
  retry: { padding: 7 },
  retryText: { color: THEME.primary, fontSize: 10, fontWeight: '800' },
  remove: { padding: 7 },
  removeText: { color: THEME.danger, fontSize: 22 },
  empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 30 },
  emptyTitle: { color: THEME.text, fontSize: 17, fontWeight: '800' },
  emptyText: { color: THEME.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
});
