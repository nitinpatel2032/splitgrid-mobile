import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMonthlyGroupReport } from '../../../hooks/useExpenses';
import { currencySymbol } from '../../../utils/currency';
import { surfaceShadow, type Theme } from '../../../ui/theme';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  monthCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 14, marginTop: 12, paddingHorizontal: 14, minHeight: 44, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  arrow: { color: THEME.primary, fontSize: 28 },
  month: { color: THEME.text, fontSize: 14, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 14, paddingTop: 10, paddingBottom: 32, gap: 10 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summary: { flex: 1, minWidth: 140, padding: 13, borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
  summaryLabel: { color: THEME.textMuted, fontSize: 11 },
  summaryValue: { color: THEME.text, fontSize: 20, fontWeight: '900', marginTop: 5 },
  card: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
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
