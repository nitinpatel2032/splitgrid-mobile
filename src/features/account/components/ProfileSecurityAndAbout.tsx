import React from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { createStyles } from '../screens/profile.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { ProfileDangerZone } from './ProfileDangerZone';

type Router = ReturnType<(typeof import('expo-router'))['useRouter']>;
interface ProfileSecurityModel {
  router: Router;
  changingPassword: boolean; setChangingPassword: (value: boolean) => void;
  currentPw: string; setCurrentPw: (value: string) => void;
  newPw: string; setNewPw: (value: string) => void;
  confirmPw: string; setConfirmPw: (value: string) => void;
  handleChangePassword: () => void;
  changePasswordMutation: { isPending: boolean };
  appVersion: string;
  installedVersionCode: number;
  updateAvailable: boolean;
  handleAppUpdate: () => void;
  androidVersion?: { latestVersionCode: number };
  checkForUpdate: () => unknown;
  checkingUpdate: boolean;
  handleLogout: () => void;
  handleDeleteAccount: (password: string) => Promise<void>;
  deleteAccountMutation: { isPending: boolean };
}

export function ProfileSecurityAndAbout({ model }: { model: ProfileSecurityModel }) {
  const { theme, mode, resolvedMode, setMode } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { router, changingPassword, setChangingPassword, currentPw, setCurrentPw, newPw, setNewPw, confirmPw, setConfirmPw, handleChangePassword, changePasswordMutation, appVersion, installedVersionCode, updateAvailable, handleAppUpdate, androidVersion, checkForUpdate, checkingUpdate, handleLogout, handleDeleteAccount, deleteAccountMutation } = model;
  return <>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Appearance</Text>
        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>Theme</Text>
          <Text style={[styles.fieldValue, { marginBottom: 10 }]}>Currently using {resolvedMode} colors</Text>
          <View style={styles.currencyPicker}>
            {(['light', 'dark', 'system'] as const).map((option) => {
              const selected = mode === option;
              return (
                <TouchableOpacity
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.currencyChip, selected && styles.currencyChipActive]}
                  onPress={() => void setMode(option)}
                >
                  <Text style={[styles.currencyChipText, selected && styles.currencyChipTextActive]}>
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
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
              placeholderTextColor={theme.textMuted}
              secureTextEntry
              value={currentPw}
              onChangeText={setCurrentPw}
            />
            <TextInput
              style={[styles.editInput, { marginTop: 10 }]}
              placeholder="New password (min 8 chars)"
              placeholderTextColor={theme.textMuted}
              secureTextEntry
              value={newPw}
              onChangeText={setNewPw}
            />
            <TextInput
              style={[styles.editInput, { marginTop: 10 }]}
              placeholder="Confirm new password"
              placeholderTextColor={theme.textMuted}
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
        <TouchableOpacity style={styles.securityCenterButton} onPress={() => router.push('/terms')}>
          <View style={{ flex: 1 }}><Text style={styles.securityCenterTitle}>Terms & Conditions</Text><Text style={styles.securityCenterSubtitle}>Rules for using SplitGrid and financial records.</Text></View>
          <Text style={styles.securityCenterArrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.securityCenterButton} onPress={() => router.push('/privacy-policy')}>
          <View style={{ flex: 1 }}><Text style={styles.securityCenterTitle}>Privacy Policy</Text><Text style={styles.securityCenterSubtitle}>How account, group and contract data is handled.</Text></View>
          <Text style={styles.securityCenterArrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.securityCenterButton} onPress={() => void Linking.openURL('https://splitgrid-backend.onrender.com/legal/delete-account').catch(() => Alert.alert('Unable to open deletion page'))}>
          <View style={{ flex: 1 }}><Text style={styles.securityCenterTitle}>Account deletion website</Text><Text style={styles.securityCenterSubtitle}>Request deletion if you cannot access the app.</Text></View>
          <Text style={styles.securityCenterArrow}>↗</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.securityCenterButton} onPress={() => void Linking.openURL('https://www.nitinpatel.me/').catch(() => Alert.alert('Unable to open website', 'https://www.nitinpatel.me/'))}>
          <View style={{ flex: 1 }}><Text style={styles.securityCenterTitle}>Visit developer website</Text><Text style={styles.securityCenterSubtitle}>Nitin Patel · nitinpatel.me</Text></View>
          <Text style={styles.securityCenterArrow}>↗</Text>
        </TouchableOpacity>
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
                ? <ActivityIndicator color={theme.accent} size="small" />
                : <Text style={styles.checkUpdateText}>Check for updates</Text>}
            </TouchableOpacity>
          )
        )}
      </View>

      {/* Logout */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>
      <ProfileDangerZone onDelete={handleDeleteAccount} isDeleting={deleteAccountMutation.isPending} />
    </>;
}
