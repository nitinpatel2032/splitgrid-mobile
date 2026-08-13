import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Linking,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore, type UserProfile } from '../../../store/authStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { saveLastMenu } from '../../../services/navigationMemory';
import { menuPath, usageModeMenu } from '../../../services/navigationRoutes';

import { createStyles } from './profile.styles';
import { ProfileAccountInfo } from '../components/ProfileAccountInfo';
import { ProfileNotificationPreferences, type NotificationPreference } from '../components/ProfileNotificationPreferences';
import { ProfileUsagePreference, type UsageMode } from '../components/ProfileUsagePreference';
import { ProfileSecurityAndAbout } from '../components/ProfileSecurityAndAbout';
import { ProfileAccordion } from '../components/ProfileAccordion';
import { UI, useThemedStyles } from '../../../ui/theme';
import { currencyLabel, SUPPORTED_CURRENCIES } from '../../../utils/currency';

const CURRENCIES = [...SUPPORTED_CURRENCIES];
type AndroidVersionInfo = {
  latestVersionCode: number;
  apkUrl?: string;
  releaseNotes?: string;
};

export default function ProfileScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
  const [openSection, setOpenSection] = useState<'personal' | 'preferences' | 'security' | null>('personal');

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
      notificationPreferences?: UserProfile['notificationPreferences'];
      defaultSplitMethod?: 'equal' | 'exact' | 'percentage' | 'shares' | 'adjustment';
      usageMode?: UsageMode;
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
            usageMode: updated.usageMode || 'everything',
            platformRole: updated.platformRole,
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
        },
        onError: (err: any) => Alert.alert('Error', err.response?.data?.error || 'Failed to update'),
      }
    );
  };

  const handleTogglePref = (key: NotificationPreference, currentVal: boolean) => {
    const currentPrefs = user?.notificationPreferences || {
      expenseCreated: true,
      settlementLogged: true,
      groupInvites: true,
      friendRequests: true,
      messages: true,
      projectActivity: true,
      paymentReminders: true,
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

  const handleSelectUsageMode = (usageMode: UsageMode) => {
    updateProfileMutation.mutate({ usageMode }, {
      onSuccess: () => { const menu = usageModeMenu(usageMode); void saveLastMenu(menu); router.replace(menuPath(menu)); },
      onError: (err: any) => Alert.alert('Could not update primary use', err.response?.data?.error || 'Please try again.'),
    });
  };

  const handleSelectSplitMethod = (method: 'equal' | 'exact' | 'percentage' | 'shares' | 'adjustment') => {
    updateProfileMutation.mutate(
      { defaultSplitMethod: method },
      {
        onSuccess: () => {
          setEditingSplitMethod(false);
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

  const accountModel = { user, editingName, setEditingName, nameValue, setNameValue, handleSaveName, updateProfileMutation, editingUsername, setEditingUsername, usernameValue, setUsernameValue, handleSaveUsername, editingPhone, setEditingPhone, phoneValue, setPhoneValue, handleSavePhone, editingCurrency, setEditingCurrency, handleSelectCurrency, currencies: CURRENCIES, editingSplitMethod, setEditingSplitMethod, handleSelectSplitMethod, editingUpi, setEditingUpi, upiValue, setUpiValue, handleSaveUpi };
  const preferencesModel = { user, handleTogglePref, isUpdating: updateProfileMutation.isPending };
  const securityModel = { router, changingPassword, setChangingPassword, currentPw, setCurrentPw, newPw, setNewPw, confirmPw, setConfirmPw, handleChangePassword, changePasswordMutation, appVersion, installedVersionCode, updateAvailable, handleAppUpdate, androidVersion, checkForUpdate, checkingUpdate };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: UI.tabBarHeight + insets.bottom + 24 }}
      scrollIndicatorInsets={{ bottom: UI.tabBarHeight + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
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
          <Text style={styles.metricVal}>{currencyLabel(user?.defaultCurrency)}</Text>
          <Text style={styles.metricLabel}>Currency</Text>
        </View>
      </View>

      <ProfileAccordion title="Personal details" subtitle="Edit profile, currency and payment defaults" icon="person-outline" open={openSection === 'personal'} onToggle={() => setOpenSection((value) => value === 'personal' ? null : 'personal')}>
        <ProfileAccountInfo model={accountModel} />
      </ProfileAccordion>

      <ProfileAccordion title="App preferences" subtitle="Choose app layout and notification alerts" icon="options-outline" open={openSection === 'preferences'} onToggle={() => setOpenSection((value) => value === 'preferences' ? null : 'preferences')}>
        <ProfileUsagePreference user={user} isUpdating={updateProfileMutation.isPending} onSelect={handleSelectUsageMode} />
        <ProfileNotificationPreferences model={preferencesModel} />
      </ProfileAccordion>

      <ProfileAccordion title="Security, appearance & about" subtitle="Theme, password, devices, legal and updates" icon="shield-checkmark-outline" open={openSection === 'security'} onToggle={() => setOpenSection((value) => value === 'security' ? null : 'security')}>
        <ProfileSecurityAndAbout model={securityModel} />
      </ProfileAccordion>

      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} accessibilityRole="button">
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>
      {user?.platformRole ? <View style={styles.section}><Text style={styles.sectionTitle}>Platform administration</Text><TouchableOpacity style={styles.securityCenterButton} onPress={() => router.push('/platform-admin')}><View style={{ flex: 1 }}><Text style={styles.securityCenterTitle}>Open administration</Text><Text style={styles.securityCenterSubtitle}>{user.platformRole} access - user management and audit history</Text></View><Text style={styles.securityCenterArrow}>{'>'}</Text></TouchableOpacity></View> : null}
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
