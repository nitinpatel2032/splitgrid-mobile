import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { PageHeader } from '../../../ui/PageHeader';
import { currencySymbol } from '../../../utils/currency';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useContracts } from '../hooks/useContracts';
import type { Contract } from '../types';
import { createStyles } from './contracts.styles';

const money = (minor: number, currency: string) => `${currencySymbol(currency)}${(minor / 100).toFixed(2)}`;

export default function ContractsScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { data = [], isLoading, isError, isRefetching, refetch } = useContracts();
  const create = () => router.push('/(contract)/create');
  const [statusFilter, setStatusFilter] = useState<'all' | Contract['status']>('all');
  const [search, setSearch] = useState('');
  const filteredContracts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return data.filter((contract) => (statusFilter === 'all' || contract.status === statusFilter)
      && (!query || [contract.name, contract.clientName, contract.reference].filter(Boolean).some((value) => String(value).toLocaleLowerCase().includes(query))));
  }, [data, statusFilter, search]);

  const renderItem = ({ item }: { item: Contract }) => {
    const utilization = Math.max(0, Math.min(item.summary.utilizationPercent, 100));
    return (
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Open ${item.name}`} activeOpacity={0.78} style={styles.card} onPress={() => router.push(`/(contract)/${item._id}`)}>
        <View style={styles.cardHeader}>
          <View style={styles.cardCopy}>
            <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
            <Text style={styles.client} numberOfLines={1}>{item.clientName}</Text>
          </View>
          <View style={styles.status}><Text style={styles.statusText}>{item.status.replace('_', ' ')}</Text></View>
        </View>
        <View style={styles.budgetRow}>
          <View style={styles.metric}><Text style={styles.metricLabel}>Budget</Text><Text style={styles.metricValue}>{money(item.summary.budget, item.currency)}</Text></View>
          <View style={styles.metric}><Text style={styles.metricLabel}>Received</Text><Text style={styles.metricValue}>{money(item.summary.received, item.currency)}</Text></View>
          <View style={styles.metric}><Text style={styles.metricLabel}>Spent</Text><Text style={[styles.metricValue, styles.spentValue]}>{money(item.summary.spent, item.currency)}</Text></View>
          <View style={styles.metric}><Text style={styles.metricLabel}>Remaining</Text><Text style={[styles.metricValue, styles.remainingValue]}>{money(item.summary.budgetRemaining, item.currency)}</Text></View>
        </View>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${utilization}%` }]} /></View>
        <View style={styles.progressMeta}><Text style={styles.progressText}>Budget used</Text><Text style={styles.progressText}>{item.summary.utilizationPercent.toFixed(1)}%</Text></View>
        {item.reference ? <Text style={styles.reference}>Ref: {item.reference}</Text> : null}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <PageHeader title="Contracts" subtitle="Track project money and team spending" right={<TouchableOpacity accessibilityRole="button" accessibilityLabel="Create contract" style={styles.addButton} onPress={create}><Text style={styles.addButtonText}>New</Text></TouchableOpacity>} />
      {isLoading ? <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /><Text style={styles.loadingText}>Loading contracts…</Text></View>
        : isError ? <View style={styles.center}><Text style={styles.errorTitle}>Could not load contracts</Text><Text style={styles.errorText}>Check your connection and try again.</Text><TouchableOpacity style={styles.retry} onPress={() => refetch()}><Text style={styles.retryText}>Try again</Text></TouchableOpacity></View>
          : <FlatList data={filteredContracts} keyExtractor={(item) => item._id} renderItem={renderItem} contentContainerStyle={filteredContracts.length ? styles.list : undefined} ListHeaderComponent={<View style={styles.filterPanel}><View style={styles.searchBox}><Ionicons name="search" size={17} color={theme.textMuted} /><TextInput style={styles.searchInput} value={search} onChangeText={setSearch} placeholder="Search contract, client, or reference" placeholderTextColor={theme.textMuted} /></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>{(['all', 'draft', 'active', 'on_hold', 'completed'] as const).map((status) => <TouchableOpacity key={status} style={[styles.filterChip, statusFilter === status && styles.filterChipActive]} onPress={() => setStatusFilter(status)}><Text style={[styles.filterChipText, statusFilter === status && styles.filterChipTextActive]}>{status === 'all' ? 'All statuses' : status.replace('_', ' ')}</Text></TouchableOpacity>)}</ScrollView></View>}refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />} ListEmptyComponent={<View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name="briefcase-outline" size={28} color={theme.primary} /></View><Text style={styles.emptyTitle}>No contracts yet</Text><Text style={styles.emptyText}>Create a contract to track its budget, payments received, spending, people, and purpose.</Text><TouchableOpacity style={styles.emptyButton} onPress={create}><Text style={styles.emptyButtonText}>Create first contract</Text></TouchableOpacity></View>} />}
    </View>
  );
}
