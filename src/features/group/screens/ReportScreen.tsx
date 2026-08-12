import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMonthlyGroupReport } from '../../../hooks/useExpenses';
import { currencySymbol } from '../../../utils/currency';

import { createStyles } from './report.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { ScreenHeader } from '../../../ui/ScreenHeader';
import { expenseCategoryDisplay } from '../../../constants/expenseCategories';

export default function GroupMonthlyReportScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ groupId: string; groupName?: string; participantCount?: string }>();
  const [monthDate, setMonthDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const month = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
  const { data: report, isLoading } = useMonthlyGroupReport(params.groupId, month);
  const money = (minor: number) => `${currencySymbol(report?.currency || 'INR')}${((minor || 0) / 100).toFixed(2)}`;
  const maxCategory = Math.max(1, ...(report?.categories || []).map((item: any) => item.amount));
  const shiftMonth = (offset: number) => setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() + offset, 1));
  const participantCount = Number(params.participantCount || report?.participantCount || 0);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Monthly Report" subtitle={String(params.groupName || 'Group')} />
      <View style={styles.monthCard}>
        <TouchableOpacity onPress={() => shiftMonth(-1)}><Text style={styles.arrow}>‹</Text></TouchableOpacity>
        <Text style={styles.month}>{monthDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Text>
        <TouchableOpacity onPress={() => shiftMonth(1)}><Text style={styles.arrow}>›</Text></TouchableOpacity>
      </View>
      {isLoading ? <View style={styles.center}><ActivityIndicator color={theme.accent} size="large" /></View> : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.summaryGrid}>
            <View style={styles.summary}><Text style={styles.summaryLabel}>Total spent</Text><Text style={styles.summaryValue}>{money(report?.total)}</Text></View>
            <View style={styles.summary}><Text style={styles.summaryLabel}>Expenses</Text><Text style={styles.summaryValue}>{report?.expenseCount || 0}</Text></View>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Compared with previous month</Text>
            <Text style={[styles.comparison, { color: (report?.changePercent || 0) > 0 ? theme.danger : theme.success }]}>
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
                <View style={styles.barLabels}><Text style={styles.barName}>{expenseCategoryDisplay(item.category)}</Text><Text style={styles.barAmount}>{money(item.amount)}</Text></View>
                <View style={styles.track}><View style={[styles.fill, { width: `${(item.amount / maxCategory) * 100}%` }]} /></View>
              </View>
            ))}
            {!report?.categories?.length && <Text style={styles.muted}>No expenses in this month.</Text>}
          </View>
          {participantCount > 1 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Who paid</Text>
              {(report?.contributions || []).map((item: any) => (
                <View key={item.memberId} style={styles.personRow}><Text style={styles.barName}>{item.name}</Text><Text style={styles.barAmount}>{money(item.amount)}</Text></View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}
