import React from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { PageHeader } from '../../ui/PageHeader';
import { THEME } from '../../ui/theme';
import { useCurrencyConversion } from '../../hooks/useCurrencyConversion';

type CurrencyAmounts = Record<string, number>;
type CategorySpending = { category: string; amount: number; percentage: number; amountsByCurrency?: CurrencyAmounts };
type MonthlySpending = { month: string; amount: number; amountsByCurrency?: CurrencyAmounts };
type Analytics = {
  totalPersonalSpending: number;
  spendingByCurrency?: CurrencyAmounts;
  categoryBreakdown: CategorySpending[];
  monthlyTrend: MonthlySpending[];
};

const CATEGORY_LABELS: Record<string, string> = {
  dining: 'Food', travel: 'Travel', groceries: 'Groceries', rent: 'Rent',
  entertainment: 'Entertainment', other: 'Other',
};

export default function AnalyticsScreen() {
  const { targetCurrency, convertMinor, formatDisplayMinor } = useCurrencyConversion();
  const { data, isLoading, isError, refetch, isRefetching } = useQuery<Analytics>({
    queryKey: ['user-analytics'],
    queryFn: async () => {
      const response = await api.get('/users/me/analytics');
      return response.data.data;
    },
  });

  if (isLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={THEME.accent} /></View>;
  }

  const convertBuckets = (buckets?: CurrencyAmounts, fallback = 0) => {
    if (!buckets) return fallback;
    const values = Object.entries(buckets).map(([currency, amount]) => convertMinor(amount, currency));
    return values.some((value) => value === null)
      ? null
      : values.reduce<number>((sum, value) => sum + (value || 0), 0);
  };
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

  return (
    <View style={styles.container}>
      <PageHeader title="Your spending" subtitle="Personal insights across active groups" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={THEME.accent} />}
      >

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
                  <Text style={styles.categoryName}>{CATEGORY_LABELS[item.category] ?? item.category}</Text>
                  <Text style={styles.categoryAmount}>{money(item.amount)} · {item.percentage.toFixed(0)}%</Text>
                </View>
                <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(item.percentage, 100)}%` }]} /></View>
              </View>
            ))}
          </View>
        </>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  content: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 36 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.background },
  eyebrow: { color: THEME.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: THEME.text, fontSize: 30, fontWeight: '800', marginTop: 5 },
  subtitle: { color: THEME.textMuted, fontSize: 14, marginTop: 6, marginBottom: 22 },
  heroCard: { backgroundColor: THEME.primary, borderRadius: 18, padding: 22, marginBottom: 16 },
  cardLabel: { color: '#D8DAFF', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  heroValue: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', marginTop: 8, marginBottom: 22 },
  metricsRow: { flexDirection: 'row', alignItems: 'center' },
  metric: { flex: 1 }, metricLabel: { color: '#D8DAFF', fontSize: 11 }, metricValue: { color: '#FFFFFF', fontWeight: '700', fontSize: 16, marginTop: 4 },
  divider: { width: 1, height: 35, backgroundColor: 'rgba(255,255,255,0.25)', marginHorizontal: 18 },
  card: { backgroundColor: THEME.card, borderColor: THEME.border, borderWidth: 1, borderRadius: 16, padding: 18, marginBottom: 16 },
  sectionTitle: { color: THEME.text, fontSize: 17, fontWeight: '700' }, sectionSubtitle: { color: THEME.textMuted, fontSize: 12, marginTop: 3, marginBottom: 20 },
  chart: { height: 180, flexDirection: 'row', alignItems: 'flex-end' },
  chartColumn: { flex: 1, height: '100%', alignItems: 'center' }, chartAmount: { color: THEME.textMuted, fontSize: 9, marginBottom: 5 },
  barTrack: { flex: 1, width: 18, justifyContent: 'flex-end', backgroundColor: THEME.background, borderRadius: 6, overflow: 'hidden' },
  monthBar: { width: '100%', backgroundColor: THEME.accent, borderRadius: 6 }, monthLabel: { color: THEME.textMuted, fontSize: 9, marginTop: 7 },
  categoryRow: { marginBottom: 18 }, categoryHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  categoryName: { color: THEME.text, fontSize: 14, fontWeight: '600', textTransform: 'capitalize' }, categoryAmount: { color: THEME.textMuted, fontSize: 12 },
  progressTrack: { height: 8, backgroundColor: THEME.background, borderRadius: 4, overflow: 'hidden' }, progressFill: { height: '100%', backgroundColor: THEME.warning, borderRadius: 4 },
  emptyCard: { backgroundColor: THEME.card, borderColor: THEME.border, borderWidth: 1, borderRadius: 16, padding: 28, alignItems: 'center' },
  emptyTitle: { color: THEME.text, fontSize: 17, fontWeight: '700' }, emptyText: { color: THEME.textMuted, fontSize: 13, marginTop: 6 },
});
