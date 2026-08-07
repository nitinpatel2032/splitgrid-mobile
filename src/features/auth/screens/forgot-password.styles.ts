import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { surfaceShadow, type Theme } from '../../../ui/theme';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  logo: { color: THEME.text, fontSize: 30, fontWeight: '900', textAlign: 'center', marginBottom: 24 },
  logoAccent: { color: THEME.accent },
  card: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: 22, borderRadius: 16, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, ...surfaceShadow(THEME) },
  steps: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginBottom: 18 },
  stepDot: { width: 24, height: 4, borderRadius: 2, backgroundColor: THEME.border },
  stepDotActive: { backgroundColor: THEME.primary },
  stepDotComplete: { backgroundColor: THEME.success },
  title: { color: THEME.text, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  description: { color: THEME.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7, marginBottom: 22 },
  label: { color: THEME.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6 },
  input: { minHeight: 48, paddingHorizontal: 13, marginBottom: 15, borderRadius: 9, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.background, color: THEME.text, fontSize: 15 },
  otp: { textAlign: 'center', letterSpacing: 10, fontSize: 22, fontWeight: '800' },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 3, borderRadius: 9, backgroundColor: THEME.primary },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  secondary: { alignItems: 'center', paddingTop: 17 },
  back: { alignItems: 'center', padding: 18 },
  link: { color: THEME.accent, fontSize: 13, fontWeight: '800' },
});
