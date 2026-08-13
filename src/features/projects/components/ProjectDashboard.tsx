import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ProjectSummary, ProjectTransaction } from '../types';
import { formatProjectMoney } from '../utils/projectMoney';
import { formatDateTime } from '../../../utils/dateTime';

type DashboardProps = { currency: string; summary: ProjectSummary; styles: any };

export function ProjectSummaryGrid({ currency, summary, styles }: DashboardProps) {
  const metrics = [
    { label: 'RECEIVED', value: summary.received },
    { label: 'TOTAL SPENT', value: summary.totalSpent },
    { label: 'BALANCE', value: summary.remaining },
  ];
  return <><View style={styles.heroMetrics}>{metrics.map((metric) => <View key={metric.label} style={styles.heroMetric}><Text style={styles.heroMetricLabel}>{metric.label}</Text><Text style={styles.heroMetricValue}>{formatProjectMoney(metric.value, currency)}</Text></View>)}</View><View style={styles.costBreakdown}><Text style={styles.costBreakdownText}>Member payments {formatProjectMoney(summary.labourExpense, currency)}</Text><Text style={styles.costBreakdownDot}>-</Text><Text style={styles.costBreakdownText}>Other {formatProjectMoney(summary.otherExpense, currency)}</Text>{summary.budget > 0 ? <><Text style={styles.costBreakdownDot}>-</Text><Text style={styles.costBreakdownText}>Budget {formatProjectMoney(summary.budget, currency)}</Text></> : null}</View></>;
}

export function ProjectQuickActions({ canWrite, canManage, styles, iconColor, onReceive, onSpend, onLedger, onManage }: { canWrite: boolean; canManage: boolean; styles: any; iconColor: string; onReceive: () => void; onSpend: () => void; onLedger: () => void; onManage: () => void }) {
  return <>{canWrite ? <View style={styles.actionRow}><TouchableOpacity accessibilityRole="button" style={[styles.action, styles.receivedAction]} onPress={onReceive}><Ionicons name="arrow-down-circle-outline" size={20} color="#ffffff" /><Text style={styles.actionText}>Receive</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" style={[styles.action, styles.expenseAction]} onPress={onSpend}><Ionicons name="arrow-up-circle-outline" size={20} color="#ffffff" /><Text style={styles.actionText}>Spending</Text></TouchableOpacity></View> : null}<View style={styles.utilityRow}><TouchableOpacity style={styles.sectionLink} onPress={onLedger}><Ionicons name="list-outline" size={17} color={iconColor} /><Text style={styles.sectionLinkText}>Ledger</Text></TouchableOpacity>{canManage ? <TouchableOpacity style={styles.sectionLink} onPress={onManage}><Ionicons name="people-outline" size={17} color={iconColor} /><Text style={styles.sectionLinkText}>People & settings</Text></TouchableOpacity> : null}</View></>;
}

export function ProjectSpendingAnalysis({ currency, summary, styles, warningColor }: DashboardProps & { warningColor: string }) {
  const categories = summary.spendingByCategory || [];
  const payees = summary.spendingByPayee || [];
  const largest = Math.max(...categories.map((item) => item.amount), 1);
  return <><View style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Where the money went</Text><Text style={styles.sectionMeta}>{summary.budget > 0 ? `${summary.utilizationPercent.toFixed(1)}% of budget` : `${categories.length} categories`}</Text></View><View style={styles.card}>{categories.length ? categories.map((item) => <View key={item.category} style={styles.breakdownRow}><View style={styles.breakdownHeader}><Text style={styles.breakdownName}>{item.category}</Text><Text style={styles.breakdownAmount}>{formatProjectMoney(item.amount, currency)}</Text></View><View style={styles.track}><View style={[styles.fill, { width: String(Math.min((item.amount / largest) * 100, 100)) + '%' }]} /></View></View>) : <EmptyAnalysis styles={styles} title="No spending yet" text="Record expense to see category analysis." />}</View></View><View style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Members and payees</Text><Text style={styles.sectionMeta}>{payees.length} payee{payees.length === 1 ? '' : 's'}</Text></View><View style={styles.card}>{payees.length ? payees.map((item) => <View key={item.payee} style={styles.transaction}><View style={[styles.transactionIcon, styles.expenseIcon]}><Ionicons name="person-outline" size={18} color={warningColor} /></View><View style={styles.transactionCopy}><Text style={styles.transactionPurpose}>{item.payee}</Text><Text style={styles.transactionMeta}>{item.count} payment{item.count === 1 ? '' : 's'}</Text></View><Text style={[styles.transactionAmount, styles.expenseAmount]}>{formatProjectMoney(item.amount, currency)}</Text></View>) : <EmptyAnalysis styles={styles} title="No payee analysis" text="Select a member or other expense when adding spending." />}</View></View></>;
}

export function ProjectTransactionRow({ item, currency, styles, successColor, warningColor }: { item: ProjectTransaction; currency: string; styles: any; successColor: string; warningColor: string }) {
  const received = item.type === 'received';
  const recorder = typeof item.recordedBy === 'object' ? item.recordedBy.name : '';
  const meta = (item.paidTo ? item.paidTo + ' - ' : '') + formatDateTime(item.date) + (recorder ? ' - ' + recorder : '');
  return <View style={styles.transaction}><View style={[styles.transactionIcon, received ? styles.receivedIcon : styles.expenseIcon]}><Ionicons name={received ? 'arrow-down' : 'arrow-up'} size={18} color={received ? successColor : warningColor} /></View><View style={styles.transactionCopy}><Text style={styles.transactionPurpose} numberOfLines={2}>{item.purpose}</Text><Text style={styles.transactionMeta}>{meta}</Text></View><Text style={[styles.transactionAmount, received ? styles.receivedAmount : styles.expenseAmount]}>{received ? '+' : '-'}{formatProjectMoney(item.amount, currency)}</Text></View>;
}

export function EmptyAnalysis({ styles, title, text }: { styles: any; title: string; text: string }) {
  return <View style={styles.empty}><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyText}>{text}</Text></View>;
}
