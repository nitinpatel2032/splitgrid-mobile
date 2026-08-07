import React from 'react';
import { Switch, Text, View } from 'react-native';

import { createStyles } from '../screens/profile.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

type NotificationPreference = 'expenseCreated' | 'settlementLogged' | 'groupInvites';
interface NotificationPreferencesModel {
  user?: {
    notificationPreferences?: Partial<Record<NotificationPreference, boolean>>;
  } | null;
  handleTogglePref: (key: NotificationPreference, currentValue: boolean) => void;
}

export function ProfileNotificationPreferences({ model }: { model: NotificationPreferencesModel }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { user, handleTogglePref } = model;
  return <>{/* Notification Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notification Preferences</Text>
        
        <View style={styles.fieldCard}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={styles.fieldLabel}>Expense Alert Notifications</Text>
              <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 2 }}>
                Get notified when others add expenses in your groups.
              </Text>
            </View>
            <Switch
              value={user?.notificationPreferences?.expenseCreated !== false}
              onValueChange={() => handleTogglePref('expenseCreated', user?.notificationPreferences?.expenseCreated !== false)}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor={user?.notificationPreferences?.expenseCreated !== false ? theme.primary : '#f4f3f4'}
            />
          </View>
        </View>

        <View style={styles.fieldCard}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={styles.fieldLabel}>Settlement Alert Notifications</Text>
              <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 2 }}>
                Get notified when others settle up debts with you.
              </Text>
            </View>
            <Switch
              value={user?.notificationPreferences?.settlementLogged !== false}
              onValueChange={() => handleTogglePref('settlementLogged', user?.notificationPreferences?.settlementLogged !== false)}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor={user?.notificationPreferences?.settlementLogged !== false ? theme.primary : '#f4f3f4'}
            />
          </View>
        </View>

        <View style={styles.fieldCard}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={styles.fieldLabel}>Group Invite Notifications</Text>
              <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 2 }}>
                Get notified when someone invites you to join a group or friend list.
              </Text>
            </View>
            <Switch
              value={user?.notificationPreferences?.groupInvites !== false}
              onValueChange={() => handleTogglePref('groupInvites', user?.notificationPreferences?.groupInvites !== false)}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor={user?.notificationPreferences?.groupInvites !== false ? theme.primary : '#f4f3f4'}
            />
          </View>
        </View>
      </View></>;
}
