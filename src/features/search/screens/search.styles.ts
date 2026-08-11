import React, { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { surfaceShadow, type Theme } from '../../../ui/theme';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  searchRow: { flexDirection: 'row', alignItems: 'center', width: '92%', maxWidth: 760, alignSelf: 'center', margin: 14, paddingHorizontal: 13, borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
  input: { flex: 1, minHeight: 48, color: THEME.text, fontSize: 14 },
  filters: { flexDirection: 'row', paddingHorizontal: 14, gap: 7, paddingBottom: 10 },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 15, borderWidth: 1, borderColor: THEME.border },
  chipActive: { borderColor: THEME.primary, backgroundColor: THEME.primary },
  chipText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  list: { paddingHorizontal: 14, paddingBottom: 30 },
  recentTitle: { color: THEME.textMuted, fontSize: 11, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
  result: { flexDirection: 'row', alignItems: 'center', minHeight: 64, padding: 12, marginBottom: 9, borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
  typeIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: THEME.primarySoft },
  typeIconText: { color: THEME.primary, fontWeight: '900' },
  resultTitle: { color: THEME.text, fontSize: 13, fontWeight: '800' },
  resultSubtitle: { color: THEME.textMuted, fontSize: 11, marginTop: 3 },
  date: { color: THEME.textMuted, fontSize: 10, marginLeft: 8 },
  empty: { alignItems: 'center', marginTop: 28, paddingHorizontal: 32, paddingVertical: 44, borderRadius: 16, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  emptyTitle: { color: THEME.text, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  emptyText: { color: THEME.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
});
