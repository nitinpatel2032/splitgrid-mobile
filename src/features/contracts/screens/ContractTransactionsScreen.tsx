import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { currencySymbol } from '../../../utils/currency';
import { formatDateTime } from '../../../utils/dateTime';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useContractTransactions, useDeleteContractTransaction } from '../hooks/useContracts';
import type { ContractRole, ContractTransaction } from '../types';
import { createStyles } from './transactions.styles';
import { exportPresetLabel, filterByExportDate, type ExportDatePreset } from '../../group/utils/groupExports';
import { exportContractCsv, exportContractPdf } from '../utils/contractExports';

type TypeFilter = 'all' | 'received' | 'expense';
const money = (minor: number, currency: string) => `${currencySymbol(currency)}${(minor / 100).toFixed(2)}`;

export default function ContractTransactionsScreen() {
  const params = useLocalSearchParams<{ id: string; currency?: string; role?: ContractRole; name?: string; client?: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [type, setType] = useState<TypeFilter>('all');
  const [datePreset, setDatePreset] = useState<ExportDatePreset>('all');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [person, setPerson] = useState('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { data = [], isLoading, isRefetching, refetch } = useContractTransactions(params.id || '', 'all');
  const remove = useDeleteContractTransaction(params.id || '');
  const currency = params.currency || 'INR';
  const canDelete = params.role === 'owner' || params.role === 'manager';
  const canEdit = canDelete || params.role === 'accountant';
  const categories = useMemo(() => [...new Set(data.map((item) => item.category).filter(Boolean))].sort(), [data]);
  const people = useMemo(() => [...new Set(data.map((item) => item.paidTo).filter((value): value is string => Boolean(value)))].sort(), [data]);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filtered = useMemo(() => filterByExportDate(data, datePreset).filter((item) => {
    const searchable = [item.purpose, item.paidTo, item.category, item.notes, typeof item.recordedBy === 'object' ? item.recordedBy.name : ''].filter(Boolean).join(' ').toLocaleLowerCase();
    return (type === 'all' || item.type === type)
      && (category === 'all' || item.category === category)
      && (person === 'all' || item.paidTo === person)
      && (!normalizedQuery || searchable.includes(normalizedQuery));
  }), [data, datePreset, type, category, person, normalizedQuery]);
  const reset = () => { setType('all'); setDatePreset('all'); setQuery(''); setCategory('all'); setPerson('all'); };
  const hasFilters = type !== 'all' || datePreset !== 'all' || query.length > 0 || category !== 'all' || person !== 'all';
  const advancedFilterCount = Number(datePreset !== 'all') + Number(category !== 'all') + Number(person !== 'all');
  const deleteEntry = (item: ContractTransaction) => Alert.alert('Delete transaction?', 'The contract totals will be recalculated. This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(item._id) }]);

  if (isLoading) return <View style={styles.center}><ActivityIndicator color={theme.primary} size="large" /></View>;
  return <View style={styles.container}>
    <View style={styles.filterPanel}>
      <View style={styles.searchRow}><Ionicons name="search" size={18} color={theme.textMuted} /><TextInput style={styles.searchInput} value={query} onChangeText={setQuery} placeholder="Purpose, person, category, or notes" placeholderTextColor={theme.textMuted} />{hasFilters ? <TouchableOpacity onPress={reset}><Text style={styles.resetText}>Reset</Text></TouchableOpacity> : null}</View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{(['all', 'received', 'expense'] as TypeFilter[]).map((item) => <TouchableOpacity key={item} style={[styles.filter, type === item && styles.filterActive]} onPress={() => setType(item)}><Text style={[styles.filterText, type === item && styles.filterTextActive]}>{item === 'expense' ? 'Spending' : item[0].toUpperCase() + item.slice(1)}</Text></TouchableOpacity>)}</ScrollView>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: filtersOpen }} style={styles.moreFilters} onPress={() => setFiltersOpen((open) => !open)}>
        <View style={{ flex: 1 }}><Text style={styles.moreFiltersTitle}>More filters</Text><Text style={styles.moreFiltersHint}>{advancedFilterCount ? advancedFilterCount + ' active' : 'Date, category and person'}</Text></View>
        <Ionicons name={filtersOpen ? 'chevron-up' : 'chevron-down'} size={18} color={theme.textMuted} />
      </TouchableOpacity>
      {filtersOpen ? <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{(['all', 'month', '30d', '90d'] as ExportDatePreset[]).map((item) => <TouchableOpacity key={item} style={[styles.filter, datePreset === item && styles.filterActive]} onPress={() => setDatePreset(item)}><Text style={[styles.filterText, datePreset === item && styles.filterTextActive]}>{exportPresetLabel(item)}</Text></TouchableOpacity>)}</ScrollView>
        {categories.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{['all', ...categories].map((item) => <TouchableOpacity key={item} style={[styles.filter, category === item && styles.filterActive]} onPress={() => setCategory(item)}><Text style={[styles.filterText, category === item && styles.filterTextActive]}>{item === 'all' ? 'All categories' : item}</Text></TouchableOpacity>)}</ScrollView> : null}
        {people.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{['all', ...people].map((item) => <TouchableOpacity key={item} style={[styles.filter, person === item && styles.filterActive]} onPress={() => setPerson(item)}><Text style={[styles.filterText, person === item && styles.filterTextActive]}>{item === 'all' ? 'All people' : item}</Text></TouchableOpacity>)}</ScrollView> : null}
      </> : null}
      <View style={styles.exportRow}><Text style={styles.resultText}>{filtered.length} record{filtered.length === 1 ? '' : 's'}</Text><TouchableOpacity style={styles.exportButton} onPress={() => void exportContractCsv(params.name || 'Contract', currency, filtered, 'all')}><Text style={styles.exportText}>CSV</Text></TouchableOpacity><TouchableOpacity style={styles.exportButton} onPress={() => void exportContractPdf(params.name || 'Contract', params.client || '', currency, filtered, 'all')}><Text style={styles.exportText}>PDF</Text></TouchableOpacity></View>
    </View>
    <FlatList data={filtered} keyExtractor={(item) => item._id} contentContainerStyle={filtered.length ? styles.list : { flexGrow: 1 }} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />} ListEmptyComponent={<View style={styles.center}><Text style={styles.emptyTitle}>No transactions</Text><Text style={styles.emptyText}>Nothing matches the selected filters.</Text></View>} renderItem={({ item }) => { const received = item.type === 'received'; const recorder = typeof item.recordedBy === 'object' ? item.recordedBy.name : ''; const edit = () => router.push({ pathname: '/(contract)/transaction', params: { contractId: params.id, transactionId: item._id, type: item.type, currency, amount: String(item.amount), purpose: item.purpose, paidTo: item.paidTo || '', labourMemberId: item.labourMemberId || '', expenseKind: item.expenseKind || 'other', paymentMethod: item.paymentMethod || 'other', date: item.date, category: item.category, notes: item.notes || '' } }); return <View style={styles.card}><View style={styles.icon}><Ionicons name={received ? 'arrow-down' : 'arrow-up'} size={19} color={received ? theme.success : theme.warning} /></View><View style={styles.copy}><Text style={styles.purpose}>{item.purpose}</Text><Text style={styles.meta}>{item.paidTo ? `${item.paidTo} · ` : ''}{received ? (item.paymentMethod || 'other').replace('_', ' ') : item.expenseKind === 'labour' || item.labourMemberId ? 'Labour expense' : 'Other expense'} · {item.category} · {formatDateTime(item.date)}{recorder ? ` · ${recorder}` : ''}</Text>{item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}{canEdit ? <View style={styles.actions}><TouchableOpacity style={styles.edit} onPress={edit}><Text style={styles.editText}>Edit</Text></TouchableOpacity>{canDelete ? <TouchableOpacity style={styles.delete} disabled={remove.isPending} onPress={() => deleteEntry(item)}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity> : null}</View> : null}</View><Text style={[styles.amount, received ? styles.received : styles.expense]}>{received ? '+' : '-'}{money(item.amount, currency)}</Text></View>; }} />
  </View>;
}