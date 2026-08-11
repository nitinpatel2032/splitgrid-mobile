import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { surfaceShadow, type Theme } from '../../../ui/theme';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  content: {
    padding: 20,
    justifyContent: 'center',
    flexGrow: 1,
  },
  headerContainer: {
    alignItems: 'center',
    marginVertical: 30,
  },
  logoText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: THEME.text,
  },
  subtext: {
    color: THEME.textMuted,
    fontSize: 14,
    marginTop: 4,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 24,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    ...surfaceShadow(THEME),
  },
  label: {
    fontSize: 12,
    color: THEME.textMuted,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  input: {
    minHeight: 48,
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
  },
  legalRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4, marginBottom: 4 },
  legalCheckbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: THEME.border, alignItems: 'center', justifyContent: 'center', marginRight: 9, marginTop: 1 },
  legalCheckboxChecked: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  legalCheck: { color: '#ffffff', fontWeight: '900', fontSize: 13 },
  legalText: { flex: 1, color: THEME.textMuted, fontSize: 12, lineHeight: 18 },
  legalLink: { color: THEME.primary, fontWeight: '800' },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: THEME.primary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 30,
    flexWrap: 'wrap',
  },
  linkText: {
    color: THEME.accent,
    fontWeight: 'bold',
  },
});
