import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { useAuthStore } from '../../../store/authStore';
import { surfaceShadow, type Theme } from '../../../ui/theme';
import { authenticateAppUnlock, getBiometricAvailability, isBiometricLockEnabled, setBiometricLockEnabled } from '../../../services/biometricLock';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  notice: { margin: 14, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: THEME.primaryBorder, backgroundColor: THEME.primarySoft },
  noticeTitle: { color: THEME.accent, fontSize: 13, fontWeight: '900' },
  noticeText: { color: THEME.textMuted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 14, paddingBottom: 30 },
  biometricCard: { flexDirection: 'row', alignItems: 'center', minHeight: 68, padding: 13, marginBottom: 12, borderRadius: 14, borderWidth: 1, borderColor: THEME.primaryBorder, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
  biometricIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: THEME.primarySoft },
  biometricIconText: { color: THEME.primary, fontSize: 22, fontWeight: '900' },
  biometricTitle: { color: THEME.text, fontSize: 12, fontWeight: '900' },
  biometricText: { color: THEME.textMuted, fontSize: 9, lineHeight: 13, marginTop: 3, paddingRight: 8 },
  revokeOthers: { minHeight: 44, justifyContent: 'center', alignItems: 'center', padding: 11, marginBottom: 10, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)' },
  revokeOthersText: { color: THEME.danger, fontSize: 12, fontWeight: '800' },
  session: { flexDirection: 'row', alignItems: 'center', minHeight: 66, padding: 13, marginBottom: 9, borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
  currentSession: { borderColor: 'rgba(34,197,94,0.45)' },
  deviceIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: THEME.primarySoft },
  deviceIconText: { color: THEME.primary, fontSize: 12 },
  deviceTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  deviceTitle: { flexShrink: 1, color: THEME.text, fontSize: 12, fontWeight: '800' },
  currentBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4, backgroundColor: 'rgba(34,197,94,0.15)' },
  currentText: { color: THEME.success, fontSize: 7, fontWeight: '900' },
  meta: { color: THEME.textMuted, fontSize: 9, marginTop: 3 },
  revokeButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginLeft: 7, paddingHorizontal: 8, paddingVertical: 6 },
  revokeText: { color: THEME.danger, fontSize: 10, fontWeight: '800' },
  accountManagement: { marginTop: 14, overflow: 'hidden', borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  accountManagementHeader: { minHeight: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 12 },
  accountManagementTitle: { color: THEME.text, fontSize: 13, fontWeight: '800' },
  accountManagementText: { color: THEME.textMuted, fontSize: 10, marginTop: 3 },
  accountManagementArrow: { color: THEME.textMuted, fontSize: 22, marginLeft: 12 },
});
