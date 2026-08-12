import React from 'react';
import { currencyLabel } from '../../../utils/currency';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { createStyles } from '../screens/profile.styles';
import type { UserProfile } from '../../../store/authStore';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

type SplitMethod = NonNullable<UserProfile['defaultSplitMethod']>;
interface ProfileAccountInfoModel {
  user: UserProfile | null;
  editingName: boolean; setEditingName: (value: boolean) => void;
  nameValue: string; setNameValue: (value: string) => void; handleSaveName: () => void;
  updateProfileMutation: { isPending: boolean };
  editingUsername: boolean; setEditingUsername: (value: boolean) => void;
  usernameValue: string; setUsernameValue: (value: string) => void; handleSaveUsername: () => void;
  editingPhone: boolean; setEditingPhone: (value: boolean) => void;
  phoneValue: string; setPhoneValue: (value: string) => void; handleSavePhone: () => void;
  editingCurrency: boolean; setEditingCurrency: (value: boolean) => void;
  handleSelectCurrency: (currency: string) => void; currencies: string[];
  editingSplitMethod: boolean; setEditingSplitMethod: (value: boolean) => void;
  handleSelectSplitMethod: (method: SplitMethod) => void;
  editingUpi: boolean; setEditingUpi: (value: boolean) => void;
  upiValue: string; setUpiValue: (value: string) => void; handleSaveUpi: () => void;
}

export function ProfileAccountInfo({ model }: { model: ProfileAccountInfoModel }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { user, editingName, setEditingName, nameValue, setNameValue, handleSaveName, updateProfileMutation, editingUsername, setEditingUsername, usernameValue, setUsernameValue, handleSaveUsername, editingPhone, setEditingPhone, phoneValue, setPhoneValue, handleSavePhone, editingCurrency, setEditingCurrency, handleSelectCurrency, currencies: CURRENCIES, editingSplitMethod, setEditingSplitMethod, handleSelectSplitMethod, editingUpi, setEditingUpi, upiValue, setUpiValue, handleSaveUpi } = model;
  return <>{/* Editable Name */}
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
          <Text style={[styles.fieldValue, { color: theme.textMuted }]}>{user?.email}</Text>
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
                placeholderTextColor={theme.textMuted}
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
                placeholderTextColor={theme.textMuted}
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
          <Text style={styles.fieldValue}>{currencyLabel(user?.defaultCurrency)}</Text>
          {editingCurrency && (
            <View style={styles.currencyPicker}>
              {CURRENCIES.map((curr: string) => (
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
                    {currencyLabel(curr)}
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
                placeholderTextColor={theme.textMuted}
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
      </View></>;
}
