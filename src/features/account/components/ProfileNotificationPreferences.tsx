import React from 'react';
import { Switch, Text, View } from 'react-native';
import { createStyles } from '../screens/profile.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export type NotificationPreference = 'expenseCreated' | 'settlementLogged' | 'groupInvites' | 'friendRequests' | 'messages' | 'contractActivity' | 'paymentReminders';

const OPTIONS: Array<{ key: NotificationPreference; title: string; description: string }> = [
  { key: 'expenseCreated', title: 'Expense alerts', description: 'When someone adds an expense involving you.' },
  { key: 'settlementLogged', title: 'Settlement alerts', description: 'When someone records a settlement with you.' },
  { key: 'groupInvites', title: 'Group invitations', description: 'When someone invites you to a group.' },
  { key: 'friendRequests', title: 'Friend requests', description: 'New requests and accepted-request updates.' },
  { key: 'messages', title: 'Chat messages', description: 'Push alerts for new direct messages.' },
  { key: 'contractActivity', title: 'Contract activity', description: 'Contract invitations and new money records.' },
  { key: 'paymentReminders', title: 'Payment reminders', description: 'Reminders sent to you by group members.' },
];

interface NotificationPreferencesModel {
  user?: { notificationPreferences?: Partial<Record<NotificationPreference, boolean>> } | null;
  handleTogglePref: (key: NotificationPreference, currentValue: boolean) => void;
  isUpdating?: boolean;
}

export function ProfileNotificationPreferences({ model }: { model: NotificationPreferencesModel }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { user, handleTogglePref, isUpdating } = model;
  return <View style={styles.section}>
    <Text style={styles.sectionTitle}>Notification Preferences</Text>
    {OPTIONS.map((option) => {
      const enabled = user?.notificationPreferences?.[option.key] !== false;
      return <View style={styles.fieldCard} key={option.key}><View style={styles.switchRow}>
        <View style={{ flex: 1, marginRight: 16 }}><Text style={styles.fieldLabel}>{option.title}</Text><Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 2 }}>{option.description}</Text></View>
        <Switch disabled={isUpdating} value={enabled} onValueChange={() => handleTogglePref(option.key, enabled)} trackColor={{ false: theme.border, true: theme.accent }} thumbColor={enabled ? theme.primary : '#f4f3f4'} />
      </View></View>;
    })}
  </View>;
}