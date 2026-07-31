import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMonthlyGroupReport } from '../../hooks/useExpenses';
import { currencySymbol } from '../../utils/currency';
import { THEME } from '../../ui/theme';

export default function GroupMonthlyReportScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ groupId: string; groupName?: string }>();
  const [monthDate, setMonthDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const month = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
  const { data: report, isLoading } = useMonthlyGroupReport(params.groupId, month);
  const money = (minor: number) => `${currencySymbol(report?.currency || 'INR')}${((minor || 0) / 100).toFixed(2)}`;
  const maxCategory = Math.max(1, ...(report?.categories || []).map((item: any) => item.amount));
  const shiftMonth = (offset: number) => setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() + offset, 1));

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Text style={styles.back}>‹</Text></TouchableOpacity>
        <View><Text style={styles.title}>Monthly Report</Text><Text style={styles.subtitle}>{params.groupName || 'Group'}</Text></View>
      </View>
      <View style={styles.monthCard}>
        <TouchableOpacity onPress={() => shiftMonth(-1)}><Text style={styles.arrow}>‹</Text></TouchableOpacity>
        <Text style={styles.month}>{monthDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Text>
        <TouchableOpacity onPress={() => shiftMonth(1)}><Text style={styles.arrow}>›</Text></TouchableOpacity>
      </View>
      {isLoading ? <View style={styles.center}><ActivityIndicator color={THEME.accent} size="large" /></View> : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.summaryGrid}>
            <View style={styles.summary}><Text style={styles.summaryLabel}>Total spent</Text><Text style={styles.summaryValue}>{money(report?.total)}</Text></View>
            <View style={styles.summary}><Text style={styles.summaryLabel}>Expenses</Text><Text style={styles.summaryValue}>{report?.expenseCount || 0}</Text></View>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Compared with previous month</Text>
            <Text style={[styles.comparison, { color: (report?.changePercent || 0) > 0 ? THEME.danger : THEME.success }]}>
              {report?.changePercent === null ? 'No previous-month spending' : `${report.changePercent > 0 ? '+' : ''}${report.changePercent}%`}
            </Text>
            <Text style={styles.muted}>Previous total: {money(report?.previousTotal)}</Text>
          </View>
          {report?.budget > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Budget</Text>
              <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(100, report.budgetUsedPercent)}%` }]} /></View>
              <Text style={styles.muted}>{report.budgetUsedPercent}% used • {money(report.total)} of {money(report.budget)}</Text>
            </View>
          )}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Spending by category</Text>
            {(report?.categories || []).map((item: any) => (
              <View key={item.category} style={styles.barRow}>
                <View style={styles.barLabels}><Text style={styles.barName}>{item.category}</Text><Text style={styles.barAmount}>{money(item.amount)}</Text></View>
                <View style={styles.track}><View style={[styles.fill, { width: `${(item.amount / maxCategory) * 100}%` }]} /></View>
              </View>
            ))}
            {!report?.categories?.length && <Text style={styles.muted}>No expenses in this month.</Text>}
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Who paid</Text>
            {(report?.contributions || []).map((item: any) => (
              <View key={item.memberId} style={styles.personRow}><Text style={styles.barName}>{item.name}</Text><Text style={styles.barAmount}>{money(item.amount)}</Text></View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 46, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: THEME.card, borderBottomWidth: 1, borderBottomColor: THEME.border },
  back: { color: THEME.text, fontSize: 36, lineHeight: 36 },
  title: { color: THEME.text, fontSize: 20, fontWeight: '900' },
  subtitle: { color: THEME.textMuted, fontSize: 11 },
  monthCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 14, marginTop: 12, paddingHorizontal: 14, minHeight: 44, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  arrow: { color: THEME.primary, fontSize: 28 },
  month: { color: THEME.text, fontSize: 14, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 14, paddingTop: 10, paddingBottom: 32, gap: 10 },
  summaryGrid: { flexDirection: 'row', gap: 10 },
  summary: { flex: 1, padding: 13, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  summaryLabel: { color: THEME.textMuted, fontSize: 11 },
  summaryValue: { color: THEME.text, fontSize: 20, fontWeight: '900', marginTop: 5 },
  card: { padding: 14, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  cardTitle: { color: THEME.text, fontSize: 13, fontWeight: '900', marginBottom: 10 },
  comparison: { fontSize: 22, fontWeight: '900' },
  muted: { color: THEME.textMuted, fontSize: 11, marginTop: 5 },
  track: { height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: THEME.background },
  fill: { height: '100%', borderRadius: 4, backgroundColor: THEME.primary },
  barRow: { marginBottom: 12 },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  barName: { color: THEME.text, fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
  barAmount: { color: THEME.accent, fontSize: 12, fontWeight: '800' },
  personRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: THEME.border },
});
