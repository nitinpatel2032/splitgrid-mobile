import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { PageHeader } from '../../../ui/PageHeader';

import { useCurrencyConversion } from '../../../hooks/useCurrencyConversion';
import { EXPENSE_CATEGORY_LABELS } from '../../../constants/expenseCategories';
import { createStyles } from './analytics.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

type CurrencyAmounts = Record<string, number>;
type CategorySpending = { category: string; amount: number; percentage: number; amountsByCurrency?: CurrencyAmounts };
type MonthlySpending = { month: string; amount: number; amountsByCurrency?: CurrencyAmounts };
type Analytics = {
  totalPersonalSpending: number;
  spendingByCurrency?: CurrencyAmounts;
  categoryBreakdown: CategorySpending[];
  monthlyTrend: MonthlySpending[];
  personalExpenseCount?: number;
  largestPersonalExpense?: number;
};

export default function AnalyticsScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [periodMonths, setPeriodMonths] = useState(6);
  const [groupId, setGroupId] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const { targetCurrency, convertMinor, formatDisplayMinor } = useCurrencyConversion();
  const { data: groups = [] } = useQuery<any[]>({
    queryKey: ['groups'],
    queryFn: async () => (await api.get('/groups')).data.data,
  });
  const { data: insightData } = useQuery({
    queryKey: ['dashboard-insights'],
    queryFn: async () => (await api.get('/users/me/dashboard-insights')).data.data as {
      currentMonthByCurrency: CurrencyAmounts;
      previousMonthByCurrency: CurrencyAmounts;
      categories: Array<{ category: string; amountsByCurrency: CurrencyAmounts }>;
      people: Array<{ id: string; name: string; amountsByCurrency: CurrencyAmounts }>;
    },
  });
  const { data: contracts = [] } = useQuery<any[]>({ queryKey: ['contracts'], queryFn: async () => (await api.get('/contracts')).data.data });  const { data, isLoading, isError, refetch, isFetching } = useQuery<Analytics>({
    queryKey: ['user-analytics', periodMonths, groupId],
    queryFn: async () => {
      const response = await api.get('/users/me/analytics', { params: { months: periodMonths, groupId: groupId === 'all' ? undefined : groupId } });
      return response.data.data;
    },
    placeholderData: (previous) => previous,
  });

  const convertBuckets = (buckets?: CurrencyAmounts, fallback = 0) => {
    if (!buckets) return fallback;
    const values = Object.entries(buckets).map(([currency, amount]) => convertMinor(amount, currency));
    return values.some((value) => value === null)
      ? null
      : values.reduce<number>((sum, value) => sum + (value || 0), 0);
  };
  const currentInsightTotal = convertBuckets(insightData?.currentMonthByCurrency);
  const previousInsightTotal = convertBuckets(insightData?.previousMonthByCurrency);
  const insightChange = currentInsightTotal !== null && previousInsightTotal !== null && previousInsightTotal > 0 ? ((currentInsightTotal - previousInsightTotal) / previousInsightTotal) * 100 : null;
  const topInsightCategory = (insightData?.categories || []).map((item) => ({ ...item, total: convertBuckets(item.amountsByCurrency) || 0 })).sort((a, b) => b.total - a.total)[0];
  const topInsightPerson = (insightData?.people || []).map((item) => ({ ...item, total: convertBuckets(item.amountsByCurrency) || 0 })).sort((a, b) => b.total - a.total)[0];
  const largestBalanceGroup = groups.map((group: any) => ({ ...group, convertedBalance: convertMinor(group.myNetBalance || 0, group.baseCurrency) })).filter((group: any) => typeof group.convertedBalance === 'number').sort((a: any, b: any) => Math.abs(b.convertedBalance) - Math.abs(a.convertedBalance))[0];
  const contractCashPosition = contracts.map((contract: any) => convertMinor(contract.summary.received - contract.summary.spent, contract.currency)).filter((value): value is number => typeof value === 'number').reduce((sum, value) => sum + value, 0);
  const months = (data?.monthlyTrend ?? []).map((item) => ({
    ...item,
    amount: convertBuckets(item.amountsByCurrency, item.amount) ?? 0,
  }));
  const convertedCategories = (data?.categoryBreakdown ?? []).map((item) => ({
    ...item,
    amount: convertBuckets(item.amountsByCurrency, item.amount) ?? 0,
  }));
  const convertedTotal = convertBuckets(data?.spendingByCurrency, data?.totalPersonalSpending ?? 0);
  const categoryTotal = convertedCategories.reduce((sum, item) => sum + item.amount, 0);
  const categories = convertedCategories.map((item) => ({
    ...item,
    percentage: categoryTotal > 0 ? (item.amount / categoryTotal) * 100 : 0,
  })).sort((a, b) => b.amount - a.amount);
  const money = (amount: number) => formatDisplayMinor(amount, targetCurrency);
  const sixMonthTotal = months.reduce((sum, item) => sum + item.amount, 0);
  const activeMonths = months.filter((item) => item.amount > 0).length;
  const monthlyAverage = activeMonths ? sixMonthTotal / activeMonths : 0;
  const highestMonth = months.reduce<MonthlySpending | undefined>(
    (highest, item) => (!highest || item.amount > highest.amount ? item : highest), undefined,
  );
  const maxMonthAmount = Math.max(...months.map((item) => item.amount), 1);
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.container}>
      <PageHeader title="Your spending" subtitle="Personal insights across active groups" />
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      ) : (
        <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.accent} />}
        >
      {isFetching && !isLoading && !refreshing && <View style={styles.filterLoading}><ActivityIndicator color={theme.accent} size="small"/><Text style={styles.filterLoadingText}>Updating insights…</Text></View>}
      <Text style={styles.filterLabel}>Period</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {[1, 3, 6, 12].map((value) => <TouchableOpacity key={value} style={[styles.chip, periodMonths === value && styles.chipActive]} onPress={() => setPeriodMonths(value)}><Text style={[styles.chipText, periodMonths === value && styles.chipTextActive]}>{value === 1 ? 'This month' : `${value} months`}</Text></TouchableOpacity>)}
      </ScrollView>
      <Text style={styles.filterLabel}>Group</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {[{ _id: 'all', name: 'All groups' }, ...groups].map((group: any) => <TouchableOpacity key={group._id} style={[styles.chip, groupId === group._id && styles.chipActive]} onPress={() => setGroupId(group._id)}><Text style={[styles.chipText, groupId === group._id && styles.chipTextActive]}>{group.name}</Text></TouchableOpacity>)}
      </ScrollView>

      <Text style={styles.insightsHeading}>Quick insights</Text>
      <View style={styles.insightGrid}>
        <View style={styles.insightCard}><Text style={styles.insightLabel}>THIS MONTH</Text><Text style={styles.insightValue}>{currentInsightTotal === null ? 'Rates unavailable' : money(currentInsightTotal)}</Text><Text style={[styles.insightMeta, insightChange !== null && { color: insightChange > 0 ? theme.warning : theme.success }]}>{insightChange === null ? 'No prior comparison' : `${insightChange > 0 ? '+' : ''}${insightChange.toFixed(0)}% vs last month`}</Text></View>
        <View style={styles.insightCard}><Text style={styles.insightLabel}>TOP CATEGORY</Text><Text style={styles.insightValue} numberOfLines={1}>{topInsightCategory ? (EXPENSE_CATEGORY_LABELS[topInsightCategory.category] || topInsightCategory.category) : 'No spending'}</Text><Text style={styles.insightMeta}>{topInsightCategory ? money(topInsightCategory.total) : 'This month'}</Text></View>
        <View style={styles.insightCard}><Text style={styles.insightLabel}>TOP PAYER</Text><Text style={styles.insightValue} numberOfLines={1}>{topInsightPerson?.name || 'No payments'}</Text><Text style={styles.insightMeta}>{topInsightPerson ? money(topInsightPerson.total) : 'This month'}</Text></View>
        <View style={styles.insightCard}><Text style={styles.insightLabel}>LARGEST OPEN BALANCE</Text><Text style={styles.insightValue} numberOfLines={1}>{largestBalanceGroup?.name || 'All settled'}</Text><Text style={styles.insightMeta}>{largestBalanceGroup ? money(Math.abs(largestBalanceGroup.convertedBalance)) : 'No unpaid balance'}</Text></View>
        <View style={[styles.insightCard, styles.wideInsight]}><Text style={styles.insightLabel}>CONTRACT CASH POSITION</Text><Text style={[styles.insightValue, { color: contractCashPosition >= 0 ? theme.success : theme.warning }]}>{money(Math.abs(contractCashPosition))}</Text><Text style={styles.insightMeta}>{contractCashPosition >= 0 ? 'Received minus spending' : 'Spending exceeds receipts'} · {contracts.length} contract{contracts.length === 1 ? '' : 's'}</Text></View>
      </View>
      {isError ? (
        <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Could not load spending</Text><Text style={styles.emptyText}>Pull down to try again.</Text></View>
      ) : data?.totalPersonalSpending === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.emptyTitle}>No spending yet</Text><Text style={styles.emptyText}>Expenses you join will appear here.</Text></View>
      ) : (
        <>
          <View style={styles.heroCard}>
            <Text style={styles.cardLabel}>ALL-TIME PERSONAL SPENDING</Text>
            <Text style={styles.heroValue}>{convertedTotal === null ? 'Rates unavailable' : money(convertedTotal)}</Text>
            <View style={styles.metricsRow}>
              <View style={styles.metric}><Text style={styles.metricLabel}>Monthly average</Text><Text style={styles.metricValue}>{money(monthlyAverage)}</Text></View>
              <View style={styles.divider} />
              <View style={styles.metric}><Text style={styles.metricLabel}>Highest month</Text><Text style={styles.metricValue}>{highestMonth?.month ?? '—'}</Text></View>
            </View>
            <View style={[styles.metricsRow, { marginTop: 16 }]}>
              <View style={styles.metric}><Text style={styles.metricLabel}>Expenses joined</Text><Text style={styles.metricValue}>{data?.personalExpenseCount || 0}</Text></View>
              <View style={styles.divider} />
              <View style={styles.metric}><Text style={styles.metricLabel}>Largest share</Text><Text style={styles.metricValue}>{money(data?.largestPersonalExpense || 0)}</Text></View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Last 6 months</Text>
            <Text style={styles.sectionSubtitle}>Your monthly share of group expenses</Text>
            <View style={styles.chart}>
              {months.map((item) => (
                <View key={item.month} style={styles.chartColumn}>
                  <Text style={styles.chartAmount}>{money(item.amount)}</Text>
                  <View style={styles.barTrack}><View style={[styles.monthBar, { height: `${Math.max((item.amount / maxMonthAmount) * 100, item.amount ? 8 : 2)}%` }]} /></View>
                  <Text style={styles.monthLabel}>{item.month}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Spending by category</Text>
            <Text style={styles.sectionSubtitle}>Where your money went</Text>
            {categories.map((item) => (
              <View key={item.category} style={styles.categoryRow}>
                <View style={styles.categoryHeader}>
                  <Text style={styles.categoryName}>{EXPENSE_CATEGORY_LABELS[item.category] ?? item.category}</Text>
                  <Text style={styles.categoryAmount}>{money(item.amount)} · {item.percentage.toFixed(0)}%</Text>
                </View>
                <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(item.percentage, 100)}%` }]} /></View>
              </View>
            ))}
          </View>
        </>
      )}
        </ScrollView>
      )}
    </View>
  );
}
