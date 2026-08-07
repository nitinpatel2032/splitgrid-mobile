import React from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { currencySymbol } from '../../../utils/currency';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useContractDetails } from '../hooks/useContracts';
import type { ContractTransaction } from '../types';
import { createStyles } from './details.styles';

const money = (minor: number, currency: string) => `${currencySymbol(currency)}${(minor / 100).toFixed(2)}`;

export default function ContractDetailsScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { data, isLoading, isError, isRefetching, refetch } = useContractDetails(id);

  if (isLoading) return <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /><Text style={styles.loadingText}>Loading contract…</Text></View>;
  if (isError || !data) return <View style={styles.center}><Text style={styles.sectionTitle}>Could not load contract</Text><TouchableOpacity style={styles.retry} onPress={() => refetch()}><Text style={styles.retryText}>Try again</Text></TouchableOpacity></View>;

  const canWrite = data.currentUserRole !== 'viewer';
  const categories = data.summary.spendingByCategory || [];
  const largestCategory = Math.max(...categories.map((item) => item.amount), 1);
  const openEntry = (type: 'received' | 'expense') => router.push({ pathname: '/(contract)/transaction', params: { contractId: id, type, currency: data.currency, contractName: data.name } });

  const transaction = (item: ContractTransaction) => {
    const received = item.type === 'received';
    const recorder = typeof item.recordedBy === 'object' ? item.recordedBy.name : '';
    return <View key={item._id} style={styles.transaction}>
      <View style={[styles.transactionIcon, received ? styles.receivedIcon : styles.expenseIcon]}><Ionicons name={received ? 'arrow-down' : 'arrow-up'} size={18} color={received ? theme.success : theme.warning} /></View>
      <View style={styles.transactionCopy}><Text style={styles.transactionPurpose} numberOfLines={2}>{item.purpose}</Text><Text style={styles.transactionMeta}>{item.paidTo ? `${item.paidTo} • ` : ''}{item.category} • {new Date(item.date).toLocaleDateString()}{recorder ? ` • ${recorder}` : ''}</Text></View>
      <Text style={[styles.transactionAmount, received ? styles.receivedAmount : styles.expenseAmount]}>{received ? '+' : '-'}{money(item.amount, data.currency)}</Text>
    </View>;
  };

  return <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />}>
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>{data.status.replace('_', ' ')} contract</Text><Text style={styles.title}>{data.name}</Text><Text style={styles.client}>{data.clientName}{data.reference ? ` • ${data.reference}` : ''}</Text>
      <View style={styles.heroMetrics}>
        <View style={styles.heroMetric}><Text style={styles.heroMetricLabel}>BUDGET</Text><Text style={styles.heroMetricValue}>{money(data.summary.budget, data.currency)}</Text></View>
        <View style={styles.heroMetric}><Text style={styles.heroMetricLabel}>RECEIVED</Text><Text style={styles.heroMetricValue}>{money(data.summary.received, data.currency)}</Text></View>
        <View style={styles.heroMetric}><Text style={styles.heroMetricLabel}>SPENT</Text><Text style={styles.heroMetricValue}>{money(data.summary.spent, data.currency)}</Text></View>
        <View style={styles.heroMetric}><Text style={styles.heroMetricLabel}>BUDGET LEFT</Text><Text style={styles.heroMetricValue}>{money(data.summary.budgetRemaining, data.currency)}</Text></View>
      </View>
    </View>
    {canWrite ? <View style={styles.actionRow}><TouchableOpacity style={[styles.action, styles.receivedAction]} onPress={() => openEntry('received')}><Text style={styles.actionText}>Record received</Text></TouchableOpacity><TouchableOpacity style={[styles.action, styles.expenseAction]} onPress={() => openEntry('expense')}><Text style={styles.actionText}>Record spending</Text></TouchableOpacity></View> : null}
    <View style={styles.utilityRow}>{data.currentUserRole === 'owner' || data.currentUserRole === 'manager' ? <TouchableOpacity style={styles.sectionLink} onPress={() => router.push({ pathname: '/(contract)/manage', params: { id } })}><Text style={styles.sectionLinkText}>Manage contract</Text></TouchableOpacity> : null}<TouchableOpacity style={styles.sectionLink} onPress={() => router.push({ pathname: '/(contract)/transactions', params: { id, currency: data.currency, role: data.currentUserRole } })}><Text style={styles.sectionLinkText}>View full ledger</Text></TouchableOpacity></View>
    <View style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Spending breakdown</Text><Text style={styles.sectionMeta}>{data.summary.utilizationPercent.toFixed(1)}% used</Text></View><View style={styles.card}>{categories.length ? categories.map((item) => <View key={item.category} style={styles.breakdownRow}><View style={styles.breakdownHeader}><Text style={styles.breakdownName}>{item.category}</Text><Text style={styles.breakdownAmount}>{money(item.amount, data.currency)}</Text></View><View style={styles.track}><View style={[styles.fill, { width: `${Math.min((item.amount / largestCategory) * 100, 100)}%` }]} /></View></View>) : <View style={styles.empty}><Text style={styles.emptyTitle}>No spending recorded</Text><Text style={styles.emptyText}>Category totals will appear after the first spending entry.</Text></View>}</View></View>
    <View style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recent transactions</Text><Text style={styles.sectionMeta}>{data.members.length} team member{data.members.length === 1 ? '' : 's'}</Text></View><View style={styles.card}>{data.recentTransactions.length ? data.recentTransactions.map(transaction) : <View style={styles.empty}><Text style={styles.emptyTitle}>No transactions yet</Text><Text style={styles.emptyText}>Record received money or spending to begin tracking.</Text></View>}</View></View>
  </ScrollView>;
}
