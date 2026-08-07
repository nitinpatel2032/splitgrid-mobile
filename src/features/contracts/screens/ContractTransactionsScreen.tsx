import React, { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { currencySymbol } from '../../../utils/currency';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useContractTransactions, useDeleteContractTransaction } from '../hooks/useContracts';
import type { ContractRole, ContractTransaction } from '../types';
import { createStyles } from './transactions.styles';

type Filter = 'all' | 'received' | 'expense';
const money = (minor: number, currency: string) => `${currencySymbol(currency)}${(minor / 100).toFixed(2)}`;

export default function ContractTransactionsScreen() {
  const params = useLocalSearchParams<{ id: string; currency?: string; role?: ContractRole }>();
  const { theme } = useAppTheme(); const styles = useThemedStyles(createStyles); const [filter, setFilter] = useState<Filter>('all');
  const { data = [], isLoading, isRefetching, refetch } = useContractTransactions(params.id || '', filter);
  const remove = useDeleteContractTransaction(params.id || '');
  const canDelete = params.role === 'owner' || params.role === 'manager';
  const deleteEntry = (item: ContractTransaction) => Alert.alert('Delete transaction?', 'The contract totals will be recalculated. This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(item._id) }]);
  if (isLoading) return <View style={styles.center}><ActivityIndicator color={theme.primary} size="large" /></View>;
  return <View style={styles.container}><View style={styles.filters}>{(['all', 'received', 'expense'] as Filter[]).map((item) => <TouchableOpacity key={item} style={[styles.filter, filter === item && styles.filterActive]} onPress={() => setFilter(item)}><Text style={[styles.filterText, filter === item && styles.filterTextActive]}>{item === 'expense' ? 'Spending' : item[0].toUpperCase() + item.slice(1)}</Text></TouchableOpacity>)}</View><FlatList data={data} keyExtractor={(item) => item._id} contentContainerStyle={data.length ? styles.list : { flexGrow: 1 }} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />} ListEmptyComponent={<View style={styles.center}><Text style={styles.emptyTitle}>No transactions</Text><Text style={styles.emptyText}>Nothing matches the selected filter.</Text></View>} renderItem={({ item }) => { const received = item.type === 'received'; const recorder = typeof item.recordedBy === 'object' ? item.recordedBy.name : ''; return <View style={styles.card}><View style={styles.icon}><Ionicons name={received ? 'arrow-down' : 'arrow-up'} size={19} color={received ? theme.success : theme.warning} /></View><View style={styles.copy}><Text style={styles.purpose}>{item.purpose}</Text><Text style={styles.meta}>{item.paidTo ? `${item.paidTo} • ` : ''}{item.category} • {new Date(item.date).toLocaleDateString()}{recorder ? ` • ${recorder}` : ''}</Text>{item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}{canDelete ? <TouchableOpacity style={styles.delete} disabled={remove.isPending} onPress={() => deleteEntry(item)}><Text style={styles.deleteText}>Delete transaction</Text></TouchableOpacity> : null}</View><Text style={[styles.amount, received ? styles.received : styles.expense]}>{received ? '+' : '-'}{money(item.amount, params.currency || 'INR')}</Text></View>; }} /></View>;
}
