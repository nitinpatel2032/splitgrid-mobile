import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  getQueuedExpenses,
  QueuedExpense,
  removeQueuedExpense,
  retryQueuedExpense,
  syncQueuedExpenses,
} from '../../../services/offlineExpenseQueue';
import { surfaceShadow, type Theme } from '../../../ui/theme';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  syncButton: { minWidth: 78, minHeight: 38, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9, backgroundColor: THEME.primary },
  syncText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  list: { padding: 14, paddingBottom: 30 },
  item: { flexDirection: 'row', alignItems: 'center', minHeight: 66, padding: 13, marginBottom: 9, borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
  reviewItem: { borderColor: 'rgba(239,68,68,0.5)' },
  itemTitle: { color: THEME.text, fontSize: 13, fontWeight: '800' },
  itemMeta: { color: THEME.textMuted, fontSize: 10, marginTop: 4 },
  error: { color: THEME.danger, fontSize: 10, lineHeight: 15, marginTop: 5 },
  retry: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center', padding: 7 },
  retryText: { color: THEME.primary, fontSize: 10, fontWeight: '800' },
  remove: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center', padding: 7 },
  removeText: { color: THEME.danger, fontSize: 22 },
  empty: { alignItems: 'center', margin: 14, marginTop: 36, paddingVertical: 44, paddingHorizontal: 30, borderRadius: 16, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  emptyTitle: { color: THEME.text, fontSize: 17, fontWeight: '800' },
  emptyText: { color: THEME.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
});
