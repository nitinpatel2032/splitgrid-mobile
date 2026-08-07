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
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { useQueryClient } from '@tanstack/react-query';
import { useFriendsList } from '../../../hooks/useFriends';
import { surfaceShadow, type Theme } from '../../../ui/theme';
import { SUPPORTED_CURRENCIES } from '../../../utils/currency';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: THEME.text,
    marginBottom: 16,
    textAlign: 'center',
    marginTop: 12,
  },
  card: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    ...surfaceShadow(THEME),
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    color: THEME.textMuted,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
  pickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    marginHorizontal: -4,
  },
  pickerButton: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    margin: 4,
    alignItems: 'center',
  },
  pickerButtonActive: {
    backgroundColor: THEME.primarySoft,
    borderColor: THEME.primary,
  },
  pickerIcon: {
    fontSize: 14,
    marginBottom: 2,
  },
  pickerText: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  pickerTextActive: {
    color: THEME.primary,
  },
  simplifyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    marginTop: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkboxChecked: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  checkmark: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  checkboxLabel: {
    color: THEME.text,
    fontSize: 14,
  },

  // Friends Invite Card
  friendsCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
    marginBottom: 16,
  },
  friendsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  friendsTitle: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  selectedBadge: {
    backgroundColor: THEME.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  selectedBadgeText: {
    color: THEME.primary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  friendsSubtitle: {
    color: THEME.textMuted,
    fontSize: 13,
    marginBottom: 14,
    lineHeight: 18,
  },
  emptyFriends: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyFriendsText: {
    color: THEME.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 6,
    backgroundColor: THEME.background,
  },
  friendRowSelected: {
    borderColor: THEME.primary,
    backgroundColor: THEME.primarySoft,
  },
  friendAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  friendAvatarSelected: {
    backgroundColor: THEME.primary,
  },
  friendAvatarText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '600',
  },
  friendEmail: {
    color: THEME.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkCircleSelected: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  checkCircleTick: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // Submit
  submitButton: {
    backgroundColor: THEME.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: THEME.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: { opacity: 0.45 },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.3,
  },
});
