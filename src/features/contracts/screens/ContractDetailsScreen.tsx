import React from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import {
  ContractQuickActions,
  ContractSpendingAnalysis,
  ContractSummaryGrid,
  ContractTransactionRow,
  EmptyAnalysis,
} from '../components/ContractDashboard';
import { useContractDetails } from '../hooks/useContracts';
import { createStyles } from './details.styles';
import { FirstUseHint } from '../../../ui/FirstUseHint';

export default function ContractDetailsScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { data, isLoading, isError, isRefetching, refetch } = useContractDetails(id);

  if (isLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /><Text style={styles.loadingText}>Loading contract…</Text></View>;
  }
  if (isError || !data) {
    return <View style={styles.center}><Text style={styles.sectionTitle}>Could not load contract</Text><TouchableOpacity style={styles.retry} onPress={() => refetch()}><Text style={styles.retryText}>Try again</Text></TouchableOpacity></View>;
  }

  const canWrite = data.currentUserRole !== 'viewer';
  const canManage = data.currentUserRole === 'owner' || data.currentUserRole === 'manager';
  const openEntry = (type: 'received' | 'expense') => router.push({
    pathname: '/(contract)/transaction',
    params: { contractId: id, type, currency: data.currency, contractName: data.name },
  });
  const openLedger = () => router.push({
    pathname: '/(contract)/transactions',
    params: { id, currency: data.currency, role: data.currentUserRole, name: data.name, client: data.clientName },
  });

  return <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />}>
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>{data.status.replace('_', ' ')} contract</Text>
      <Text style={styles.title}>{data.name}</Text>
      <Text style={styles.client}>Party / Client: {data.clientName}{data.reference ? ' · ' + data.reference : ''}</Text>
      <ContractSummaryGrid currency={data.currency} summary={data.summary} styles={styles} />
    </View>

    <FirstUseHint id="contract-ledger" title="Keep the ledger current" text="Use Receive for client payments and Spending for labour or other project costs. Totals update automatically." />

    <ContractQuickActions
      canWrite={canWrite}
      canManage={canManage}
      styles={styles}
      onReceive={() => openEntry('received')}
      onSpend={() => openEntry('expense')}
      onLedger={openLedger}
      onManage={() => router.push({ pathname: '/(contract)/manage', params: { id } })}
    />

    <ContractSpendingAnalysis currency={data.currency} summary={data.summary} styles={styles} warningColor={theme.warning} />

    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Latest activity</Text>
        <TouchableOpacity onPress={openLedger}><Text style={styles.sectionLinkText}>See all</Text></TouchableOpacity>
      </View>
      <View style={styles.card}>
        {data.recentTransactions.length ? data.recentTransactions.map((item) => <ContractTransactionRow key={item._id} item={item} currency={data.currency} styles={styles} successColor={theme.success} warningColor={theme.warning} />) : <EmptyAnalysis styles={styles} title="Nothing recorded yet" text="Record an amount received or an expense to start the ledger." />}
      </View>
    </View>
  </ScrollView>;
}