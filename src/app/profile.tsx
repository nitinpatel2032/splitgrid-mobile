import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Linking,
  Platform,
  Switch,
} from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { THEME } from '../ui/theme';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD'];
type AndroidVersionInfo = {
  latestVersionCode: number;
  apkUrl?: string;
  releaseNotes?: string;
};

export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, logout, login, accessToken, refreshToken } = useAuthStore();
  const installedVersionCode = Number(
    Constants.nativeBuildVersion || Constants.expoConfig?.android?.versionCode || 0
  );
  const appVersion = Constants.expoConfig?.version || '1.0.0';
  const { data: androidVersion, isFetching: checkingUpdate, refetch: checkForUpdate } = useQuery<AndroidVersionInfo>({
    queryKey: ['android-app-version'],
    queryFn: async () => {
      const { data } = await api.get('/app/android-version');
      return data.data;
    },
    enabled: Platform.OS === 'android',
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
  const updateAvailable = Boolean(
    androidVersion?.apkUrl
    && androidVersion.latestVersionCode > installedVersionCode
  );

  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(user?.name || '');
  const [editingUsername, setEditingUsername] = useState(false);
  const [usernameValue, setUsernameValue] = useState(user?.username || '');
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneValue, setPhoneValue] = useState(user?.phone || '');
  const [editingCurrency, setEditingCurrency] = useState(false);
  const [editingUpi, setEditingUpi] = useState(false);
  const [upiValue, setUpiValue] = useState(user?.upiId || '');
  const [editingSplitMethod, setEditingSplitMethod] = useState(false);

  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  const { data: groups } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => {
      const { data } = await api.get('/groups');
      return data.data;
    },
    enabled: !!user,
  });

  const { data: friends } = useQuery({
    queryKey: ['friends'],
    queryFn: async () => {
      const { data } = await api.get('/friends');
      return data.data;
    },
    enabled: !!user,
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (fields: { 
      name?: string; 
      username?: string;
      phone?: string;
      defaultCurrency?: string; 
      upiId?: string | null;
      notificationPreferences?: {
        expenseCreated: boolean;
        settlementLogged: boolean;
        groupInvites: boolean;
      };
      defaultSplitMethod?: 'equal' | 'exact' | 'percentage' | 'shares' | 'adjustment';
    }) => {
      const { data } = await api.put('/users/me', fields);
      return data.data;
    },
    onSuccess: (updated) => {
      // Update store with latest profile data
      if (user && accessToken && refreshToken) {
        login(
          {
            id: updated.id,
            email: updated.email,
            name: updated.name,
            username: updated.username,
            phone: updated.phone,
            defaultCurrency: updated.defaultCurrency,
            avatarUrl: updated.avatarUrl,
            upiId: updated.upiId,
            notificationPreferences: updated.notificationPreferences,
            defaultSplitMethod: updated.defaultSplitMethod,
          },
          accessToken,
          refreshToken
        );
      }
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (body: { currentPassword: string; newPassword: string }) => {
      const { data } = await api.put('/users/me/password', body);
      return data;
    },
  });

  const handleSaveName = () => {
    if (!nameValue.trim()) {
      Alert.alert('Error', 'Name cannot be empty');
      return;
    }
    updateProfileMutation.mutate(
      { name: nameValue.trim() },
      {
        onSuccess: () => {
          setEditingName(false);
          Alert.alert('Updated', 'Your name has been updated.');
        },
        onError: (err: any) => Alert.alert('Error', err.response?.data?.error || 'Failed to update'),
      }
    );
  };

  const handleSaveUsername = () => {
    const username = usernameValue.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      Alert.alert('Invalid username', 'Use 3-24 lowercase letters, numbers, or underscores.');
      return;
    }
    updateProfileMutation.mutate({ username }, {
      onSuccess: () => setEditingUsername(false),
      onError: (err: any) => Alert.alert('Error', err.response?.data?.error || 'Failed to update username'),
    });
  };

  const handleSavePhone = () => {
    if (phoneValue.replace(/\D/g, '').length < 7) {
      Alert.alert('Invalid mobile number', 'Enter a valid mobile number including country code.');
      return;
    }
    updateProfileMutation.mutate({ phone: phoneValue.trim() }, {
      onSuccess: () => setEditingPhone(false),
      onError: (err: any) => Alert.alert('Error', err.response?.data?.error || 'Failed to update mobile number'),
    });
  };

  const handleSelectCurrency = (curr: string) => {
    updateProfileMutation.mutate(
      { defaultCurrency: curr },
      {
        onSuccess: () => {
          setEditingCurrency(false);
          Alert.alert('Updated', `Default currency set to ${curr}.`);
        },
        onError: (err: any) => Alert.alert('Error', err.response?.data?.error || 'Failed to update'),
      }
    );
  };

  const handleTogglePref = (key: 'expenseCreated' | 'settlementLogged' | 'groupInvites', currentVal: boolean) => {
    const currentPrefs = user?.notificationPreferences || {
      expenseCreated: true,
      settlementLogged: true,
      groupInvites: true,
    };
    const newPrefs = {
      ...currentPrefs,
      [key]: !currentVal,
    };

    updateProfileMutation.mutate(
      { notificationPreferences: newPrefs },
      {
        onError: (err: any) => {
          Alert.alert('Error', err.response?.data?.error || 'Failed to update notification settings');
        },
      }
    );
  };

  const handleSelectSplitMethod = (method: 'equal' | 'exact' | 'percentage' | 'shares' | 'adjustment') => {
    updateProfileMutation.mutate(
      { defaultSplitMethod: method },
      {
        onSuccess: () => {
          setEditingSplitMethod(false);
          Alert.alert('Updated', `Default split method updated to ${method.toUpperCase()}.`);
        },
        onError: (err: any) => Alert.alert('Error', err.response?.data?.error || 'Failed to update settings'),
      }
    );
  };

  const handleSaveUpi = () => {
    if (upiValue.trim() && !/^[\w.-]+@[\w.-]+$/.test(upiValue.trim())) {
      Alert.alert('Error', 'Please enter a valid UPI ID (e.g. user@bank)');
      return;
    }
    updateProfileMutation.mutate(
      { upiId: upiValue.trim() || null },
      {
        onSuccess: () => {
          setEditingUpi(false);
          Alert.alert('Updated', 'Your UPI ID has been updated.');
        },
        onError: (err: any) => Alert.alert('Error', err.response?.data?.error || 'Failed to update UPI ID'),
      }
    );
  };

  const handleChangePassword = () => {
    if (!currentPw || !newPw || !confirmPw) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    if (newPw !== confirmPw) {
      Alert.alert('Error', 'New passwords do not match');
      return;
    }
    if (newPw.length < 8) {
      Alert.alert('Error', 'Password must be at least 8 characters');
      return;
    }
    changePasswordMutation.mutate(
      { currentPassword: currentPw, newPassword: newPw },
      {
        onSuccess: () => {
          setChangingPassword(false);
          setCurrentPw('');
          setNewPw('');
          setConfirmPw('');
          Alert.alert('Password updated', 'Please log in again with your new password.', [
            {
              text: 'Log in',
              onPress: () => {
                logout();
                queryClient.clear();
                router.replace('/(auth)/login');
              },
            },
          ]);
        },
        onError: (err: any) =>
          Alert.alert('Error', err.response?.data?.error || 'Failed to change password'),
      }
    );
  };

  const handleLogout = () => {
    Alert.alert('Confirm Logout', 'Are you sure you want to log out from SplitGrid?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            if (refreshToken) await api.post('/auth/logout', { refreshToken });
          } catch {
            // Local logout must still succeed if the device is offline.
          } finally {
            logout();
            queryClient.clear();
            router.replace('/(auth)/login');
          }
        },
      },
    ]);
  };

  const handleAppUpdate = () => {
    if (!androidVersion?.apkUrl) return;
    Alert.alert(
      'Update SplitGrid',
      androidVersion.releaseNotes || 'A newer version of SplitGrid is available.',
      [
        { text: 'Later', style: 'cancel' },
        {
          text: 'Download',
          onPress: () => {
            void Linking.openURL(androidVersion.apkUrl!);
          },
        },
      ],
    );
  };

  const initialLetter = user?.name ? user.name.substring(0, 1).toUpperCase() : 'N';

  return (
    <ScrollView style={styles.container}>
      {/* Avatar Header */}
      <View style={styles.header}>
        <View style={styles.avatarLarge}>
          <Text style={styles.avatarText}>{initialLetter}</Text>
        </View>
        <Text style={styles.userName}>{user?.name || 'User'}</Text>
        <Text style={styles.userEmail}>{user?.email}</Text>
      </View>

      {/* Stats */}
      <View style={styles.metricsContainer}>
        <View style={styles.metricBox}>
          <Text style={styles.metricVal}>{groups?.length ?? 0}</Text>
          <Text style={styles.metricLabel}>Groups</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricBox}>
          <Text style={styles.metricVal}>{friends?.length ?? 0}</Text>
          <Text style={styles.metricLabel}>Friends</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricBox}>
          <Text style={styles.metricVal}>{user?.defaultCurrency || 'INR'}</Text>
          <Text style={styles.metricLabel}>Currency</Text>
        </View>
      </View>

      {/* Editable Name */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account Info</Text>

        <View style={styles.fieldCard}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Display Name</Text>
            {!editingName && (
              <TouchableOpacity onPress={() => { setEditingName(true); setNameValue(user?.name || ''); }}>
                <Text style={styles.editLink}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
          {editingName ? (
            <View style={styles.editRow}>
              <TextInput
                style={styles.editInput}
                value={nameValue}
                onChangeText={setNameValue}
                autoFocus
                returnKeyType="done"
              />
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveName}
                disabled={updateProfileMutation.isPending}
              >
                {updateProfileMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Save</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setEditingName(false)}
              >
                <Text style={styles.cancelBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.fieldValue}>{user?.name || '—'}</Text>
          )}
        </View>

        <View style={styles.fieldCard}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Email</Text>
          </View>
          <Text style={[styles.fieldValue, { color: THEME.textMuted }]}>{user?.email}</Text>
        </View>

        <View style={styles.fieldCard}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Username</Text>
            {!editingUsername && (
              <TouchableOpacity onPress={() => { setEditingUsername(true); setUsernameValue(user?.username || ''); }}>
                <Text style={styles.editLink}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
          {editingUsername ? (
            <View style={styles.editRow}>
              <TextInput
                style={styles.editInput}
                value={usernameValue}
                onChangeText={(value) => setUsernameValue(value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                autoCapitalize="none"
                maxLength={24}
                placeholder="your_username"
                placeholderTextColor={THEME.textMuted}
              />
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveUsername}>
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.fieldValue}>{user?.username ? `@${user.username}` : 'Set a username so friends can find you'}</Text>
          )}
        </View>

        <View style={styles.fieldCard}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Mobile Number</Text>
            {!editingPhone && (
              <TouchableOpacity onPress={() => { setEditingPhone(true); setPhoneValue(user?.phone || ''); }}>
                <Text style={styles.editLink}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
          {editingPhone ? (
            <View style={styles.editRow}>
              <TextInput
                style={styles.editInput}
                value={phoneValue}
                onChangeText={setPhoneValue}
                keyboardType="phone-pad"
                placeholder="+91 9876543210"
                placeholderTextColor={THEME.textMuted}
              />
              <TouchableOpacity style={styles.saveBtn} onPress={handleSavePhone}>
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.fieldValue}>{user?.phone || 'Set a mobile number so friends can find you'}</Text>
          )}
        </View>

        {/* Currency picker */}
        <View style={styles.fieldCard}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Default Currency</Text>
            <TouchableOpacity onPress={() => setEditingCurrency(!editingCurrency)}>
              <Text style={styles.editLink}>{editingCurrency ? 'Cancel' : 'Change'}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.fieldValue}>{user?.defaultCurrency || 'INR'}</Text>
          {editingCurrency && (
            <View style={styles.currencyPicker}>
              {CURRENCIES.map((curr) => (
                <TouchableOpacity
                  key={curr}
                  style={[
                    styles.currencyChip,
                    user?.defaultCurrency === curr && styles.currencyChipActive,
                  ]}
                  onPress={() => handleSelectCurrency(curr)}
                  disabled={updateProfileMutation.isPending}
                >
                  <Text style={[
                    styles.currencyChipText,
                    user?.defaultCurrency === curr && styles.currencyChipTextActive,
                  ]}>
                    {curr}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Default Split Method picker */}
        <View style={styles.fieldCard}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Default Split Method</Text>
            <TouchableOpacity onPress={() => setEditingSplitMethod(!editingSplitMethod)}>
              <Text style={styles.editLink}>{editingSplitMethod ? 'Cancel' : 'Change'}</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.fieldValue, { textTransform: 'uppercase' }]}>
            {user?.defaultSplitMethod || 'equal'}
          </Text>
          {editingSplitMethod && (
            <View style={styles.currencyPicker}>
              {(['equal', 'exact', 'percentage', 'shares', 'adjustment'] as const).map((method) => (
                <TouchableOpacity
                  key={method}
                  style={[
                    styles.currencyChip,
                    (user?.defaultSplitMethod || 'equal') === method && styles.currencyChipActive,
                  ]}
                  onPress={() => handleSelectSplitMethod(method)}
                  disabled={updateProfileMutation.isPending}
                >
                  <Text style={[
                    styles.currencyChipText,
                    (user?.defaultSplitMethod || 'equal') === method && styles.currencyChipTextActive,
                  ]}>
                    {method.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* UPI ID Field */}
        <View style={styles.fieldCard}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>UPI ID (for Settle Up)</Text>
            {!editingUpi && (
              <TouchableOpacity onPress={() => { setEditingUpi(true); setUpiValue(user?.upiId || ''); }}>
                <Text style={styles.editLink}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
          {editingUpi ? (
            <View style={styles.editRow}>
              <TextInput
                style={styles.editInput}
                value={upiValue}
                onChangeText={setUpiValue}
                placeholder="e.g. name@bank"
                placeholderTextColor={THEME.textMuted}
                autoFocus
                returnKeyType="done"
              />
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveUpi}
                disabled={updateProfileMutation.isPending}
              >
                {updateProfileMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Save</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setEditingUpi(false)}
              >
                <Text style={styles.cancelBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.fieldValue}>{user?.upiId || 'Not set (Add to receive instant UPI payments)'}</Text>
          )}
        </View>
      </View>

      {/* Notification Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notification Preferences</Text>
        
        <View style={styles.fieldCard}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={styles.fieldLabel}>Expense Alert Notifications</Text>
              <Text style={{ color: THEME.textMuted, fontSize: 11, marginTop: 2 }}>
                Get notified when others add expenses in your groups.
              </Text>
            </View>
            <Switch
              value={user?.notificationPreferences?.expenseCreated !== false}
              onValueChange={() => handleTogglePref('expenseCreated', user?.notificationPreferences?.expenseCreated !== false)}
              trackColor={{ false: THEME.border, true: THEME.accent }}
              thumbColor={user?.notificationPreferences?.expenseCreated !== false ? THEME.primary : '#f4f3f4'}
            />
          </View>
        </View>

        <View style={styles.fieldCard}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={styles.fieldLabel}>Settlement Alert Notifications</Text>
              <Text style={{ color: THEME.textMuted, fontSize: 11, marginTop: 2 }}>
                Get notified when others settle up debts with you.
              </Text>
            </View>
            <Switch
              value={user?.notificationPreferences?.settlementLogged !== false}
              onValueChange={() => handleTogglePref('settlementLogged', user?.notificationPreferences?.settlementLogged !== false)}
              trackColor={{ false: THEME.border, true: THEME.accent }}
              thumbColor={user?.notificationPreferences?.settlementLogged !== false ? THEME.primary : '#f4f3f4'}
            />
          </View>
        </View>

        <View style={styles.fieldCard}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, marginRight: 16 }}>
              <Text style={styles.fieldLabel}>Group Invite Notifications</Text>
              <Text style={{ color: THEME.textMuted, fontSize: 11, marginTop: 2 }}>
                Get notified when someone invites you to join a group or friend list.
              </Text>
            </View>
            <Switch
              value={user?.notificationPreferences?.groupInvites !== false}
              onValueChange={() => handleTogglePref('groupInvites', user?.notificationPreferences?.groupInvites !== false)}
              trackColor={{ false: THEME.border, true: THEME.accent }}
              thumbColor={user?.notificationPreferences?.groupInvites !== false ? THEME.primary : '#f4f3f4'}
            />
          </View>
        </View>
      </View>

      {/* Change Password */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Security</Text>
          <TouchableOpacity onPress={() => setChangingPassword(!changingPassword)}>
            <Text style={styles.editLink}>{changingPassword ? 'Cancel' : 'Change Password'}</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.securityCenterButton} onPress={() => router.push('/security-center')}>
          <View style={{ flex: 1 }}>
            <Text style={styles.securityCenterTitle}>Devices & Sessions</Text>
            <Text style={styles.securityCenterSubtitle}>Review active devices and revoke access.</Text>
          </View>
          <Text style={styles.securityCenterArrow}>›</Text>
        </TouchableOpacity>

        {changingPassword && (
          <View style={styles.passwordCard}>
            <TextInput
              style={styles.editInput}
              placeholder="Current password"
              placeholderTextColor={THEME.textMuted}
              secureTextEntry
              value={currentPw}
              onChangeText={setCurrentPw}
            />
            <TextInput
              style={[styles.editInput, { marginTop: 10 }]}
              placeholder="New password (min 8 chars)"
              placeholderTextColor={THEME.textMuted}
              secureTextEntry
              value={newPw}
              onChangeText={setNewPw}
            />
            <TextInput
              style={[styles.editInput, { marginTop: 10 }]}
              placeholder="Confirm new password"
              placeholderTextColor={THEME.textMuted}
              secureTextEntry
              value={confirmPw}
              onChangeText={setConfirmPw}
            />
            <TouchableOpacity
              style={[styles.saveBtn, { marginTop: 12, alignSelf: 'flex-end', paddingHorizontal: 20 }]}
              onPress={handleChangePassword}
              disabled={changePasswordMutation.isPending}
            >
              {changePasswordMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Update Password</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* App Info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.fieldCard}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>App Version</Text>
            <Text style={styles.fieldValue}>{appVersion} ({installedVersionCode})</Text>
          </View>
        </View>
        {Platform.OS === 'android' && (
          updateAvailable ? (
            <TouchableOpacity style={styles.updateCard} onPress={handleAppUpdate}>
              <View style={{ flex: 1 }}>
                <Text style={styles.updateTitle}>Update app</Text>
                <Text style={styles.updateSubtitle}>
                  Build {androidVersion?.latestVersionCode} is available
                </Text>
              </View>
              <View style={styles.updateAction}>
                <Text style={styles.updateActionText}>Download</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.checkUpdateButton}
              onPress={() => checkForUpdate()}
              disabled={checkingUpdate}
            >
              {checkingUpdate
                ? <ActivityIndicator color={THEME.accent} size="small" />
                : <Text style={styles.checkUpdateText}>Check for updates</Text>}
            </TouchableOpacity>
          )
        )}
      </View>

      {/* Logout */}
      <View style={[styles.section, { paddingBottom: 48 }]}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  header: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 28,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    backgroundColor: THEME.card,
  },
  avatarLarge: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: THEME.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: THEME.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  },
  avatarText: { color: '#fff', fontSize: 36, fontWeight: 'bold' },
  userName: { color: THEME.text, fontSize: 22, fontWeight: 'bold' },
  userEmail: { color: THEME.textMuted, fontSize: 14, marginTop: 4 },
  metricsContainer: {
    flexDirection: 'row',
    backgroundColor: THEME.card,
    marginHorizontal: 16,
    marginTop: -20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingVertical: 16,
    elevation: 4,
  },
  metricBox: { flex: 1, alignItems: 'center' },
  metricVal: { fontSize: 20, fontWeight: 'bold', color: THEME.accent },
  metricLabel: { fontSize: 11, color: THEME.textMuted, marginTop: 3 },
  metricDivider: { width: 1, backgroundColor: THEME.border },
  section: { paddingHorizontal: 16, paddingTop: 24 },
  sectionTitle: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  fieldCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    marginBottom: 10,
  },
  fieldRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  fieldLabel: { color: THEME.textMuted, fontSize: 12 },
  fieldValue: { color: THEME.text, fontSize: 15, fontWeight: '500' },
  editLink: { color: THEME.accent, fontSize: 13, fontWeight: 'bold' },
  editRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  editInput: {
    flex: 1,
    backgroundColor: THEME.background,
    color: THEME.text,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  saveBtn: {
    backgroundColor: THEME.accent,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginLeft: 8,
  },
  saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  cancelBtn: {
    marginLeft: 6,
    padding: 9,
  },
  cancelBtnText: { color: THEME.textMuted, fontSize: 16 },
  currencyPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
    gap: 8,
  },
  currencyChip: {
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  currencyChipActive: {
    backgroundColor: 'rgba(20,184,166,0.15)',
    borderColor: THEME.accent,
  },
  currencyChipText: { color: THEME.textMuted, fontWeight: '600' },
  currencyChipTextActive: { color: THEME.accent },
  passwordCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
  },
  logoutButton: {
    borderColor: THEME.danger,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  logoutText: { color: THEME.danger, fontSize: 16, fontWeight: 'bold' },
  securityCenterButton: { flexDirection: 'row', alignItems: 'center', padding: 13, borderRadius: 10, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card, marginBottom: 12 },
  securityCenterTitle: { color: THEME.text, fontSize: 13, fontWeight: '800' },
  securityCenterSubtitle: { color: THEME.textMuted, fontSize: 11, marginTop: 3 },
  securityCenterArrow: { color: THEME.primary, fontSize: 24 },
  updateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(99,102,241,0.12)',
    borderWidth: 1,
    borderColor: THEME.primary,
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
  },
  updateTitle: { color: THEME.text, fontSize: 14, fontWeight: '800' },
  updateSubtitle: { color: THEME.textMuted, fontSize: 11, marginTop: 3 },
  updateArrow: { color: THEME.primary, fontSize: 24, fontWeight: '700', marginLeft: 12 },
  updateAction: { backgroundColor: THEME.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 12 },
  updateActionText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  checkUpdateButton: { alignItems: 'center', paddingVertical: 10, marginTop: 4 },
  checkUpdateText: { color: THEME.accent, fontSize: 13, fontWeight: '700' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
});
