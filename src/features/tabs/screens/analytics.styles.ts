import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { PageHeader } from '../../../ui/PageHeader';
import { surfaceShadow, type Theme } from '../../../ui/theme';
import { useCurrencyConversion } from '../../../hooks/useCurrencyConversion';
import { EXPENSE_CATEGORY_LABELS } from '../../../constants/expenseCategories';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  content: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 36 },
  filterLabel: { color: THEME.textMuted, fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginBottom: 7 },
  filterLoading: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-end', minHeight: 22, marginBottom: 5 },
  filterLoadingText: { color: THEME.textMuted, fontSize: 10, fontWeight: '700' },
  filters: { gap: 7, paddingBottom: 13 },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  chipActive: { borderColor: THEME.primary, backgroundColor: THEME.primary },
  chipText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.background },
  eyebrow: { color: THEME.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: THEME.text, fontSize: 30, fontWeight: '800', marginTop: 5 },
  subtitle: { color: THEME.textMuted, fontSize: 14, marginTop: 6, marginBottom: 22 },
  insightsHeading: { color: THEME.text, fontSize: 17, fontWeight: '800', marginTop: 4, marginBottom: 10 },
  insightGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  insightCard: { flexGrow: 1, width: '47%', minWidth: 145, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
  wideInsight: { width: '100%' },
  insightLabel: { color: THEME.textMuted, fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
  insightValue: { color: THEME.text, fontSize: 16, fontWeight: '900', marginTop: 7 },
  insightMeta: { color: THEME.textMuted, fontSize: 10, lineHeight: 15, marginTop: 4 },  heroCard: { backgroundColor: THEME.primary, borderRadius: 20, padding: 20, marginBottom: 16, ...surfaceShadow(THEME) },
  cardLabel: { color: 'rgba(255,255,255,0.78)', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  heroValue: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', marginTop: 8, marginBottom: 22 },
  metricsRow: { flexDirection: 'row', alignItems: 'center' },
  metric: { flex: 1, minWidth: 80 }, metricLabel: { color: 'rgba(255,255,255,0.78)', fontSize: 11 }, metricValue: { color: THEME.white, fontWeight: '700', fontSize: 16, marginTop: 4 },
  divider: { width: 1, height: 35, backgroundColor: 'rgba(255,255,255,0.25)', marginHorizontal: 18 },
  card: { backgroundColor: THEME.card, borderColor: THEME.border, borderWidth: 1, borderRadius: 16, padding: 18, marginBottom: 16, ...surfaceShadow(THEME) },
  sectionTitle: { color: THEME.text, fontSize: 17, fontWeight: '700' }, sectionSubtitle: { color: THEME.textMuted, fontSize: 12, marginTop: 3, marginBottom: 20 },
  chart: { height: 180, flexDirection: 'row', alignItems: 'flex-end' },
  chartColumn: { flex: 1, height: '100%', alignItems: 'center' }, chartAmount: { color: THEME.textMuted, fontSize: 9, marginBottom: 5 },
  barTrack: { flex: 1, width: 18, justifyContent: 'flex-end', backgroundColor: THEME.background, borderRadius: 6, overflow: 'hidden' },
  monthBar: { width: '100%', backgroundColor: THEME.accent, borderRadius: 6 }, monthLabel: { color: THEME.textMuted, fontSize: 9, marginTop: 7 },
  categoryRow: { marginBottom: 18 }, categoryHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  categoryName: { color: THEME.text, fontSize: 14, fontWeight: '600', textTransform: 'capitalize' }, categoryAmount: { color: THEME.textMuted, fontSize: 12 },
  progressTrack: { height: 8, backgroundColor: THEME.background, borderRadius: 4, overflow: 'hidden' }, progressFill: { height: '100%', backgroundColor: THEME.warning, borderRadius: 4 },
  emptyCard: { backgroundColor: THEME.card, borderColor: THEME.border, borderWidth: 1, borderRadius: 16, padding: 28, alignItems: 'center', ...surfaceShadow(THEME) },
  emptyTitle: { color: THEME.text, fontSize: 17, fontWeight: '700' }, emptyText: { color: THEME.textMuted, fontSize: 13, marginTop: 6 },
});
