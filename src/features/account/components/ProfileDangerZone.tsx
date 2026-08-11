import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { createStyles } from '../screens/profile.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export function ProfileDangerZone({ onDelete, isDeleting }: { onDelete: (password: string) => Promise<void>; isDeleting: boolean }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const canDelete = password.length > 0 && confirmation === 'DELETE' && !isDeleting;

  const close = () => {
    if (isDeleting) return;
    setVisible(false);
    setPassword('');
    setConfirmation('');
  };

  const submit = async () => {
    try {
      await onDelete(password);
      close();
    } catch {
      // The parent displays the API error and keeps this form open for correction.
    }
  };

  return <View style={[styles.section, { paddingBottom: 48 }]}>
    <Text style={styles.sectionTitle}>Account</Text>
    <TouchableOpacity style={styles.deleteAccountButton} onPress={() => setVisible(true)} accessibilityRole="button">
      <Text style={styles.deleteAccountTitle}>Delete account</Text>
      <Text style={styles.deleteAccountSubtitle}>Permanently remove your access and personal data</Text>
    </TouchableOpacity>
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.deleteModalCard}>
          <Text style={styles.deleteModalTitle}>Delete your account?</Text>
          <Text style={styles.deleteModalText}>This cannot be undone. Shared expense history remains anonymized so other members’ balances stay correct. You must delete owned groups and contracts first.</Text>

          <Text style={styles.deleteInputLabel}>Current password</Text>
          <TextInput
            style={styles.deleteInput}
            placeholder="Enter your current password"
            placeholderTextColor={theme.textMuted}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            value={password}
            onChangeText={setPassword}
            editable={!isDeleting}
          />
          <Text style={styles.deleteInputLabel}>Confirmation</Text>
          <TextInput
            style={styles.deleteInput}
            placeholder="Type DELETE"
            placeholderTextColor={theme.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            value={confirmation}
            onChangeText={(value) => setConfirmation(value.toUpperCase())}
            editable={!isDeleting}
          />
          <Text style={styles.deleteInputHint}>Enter DELETE exactly to enable permanent deletion.</Text>

          <View style={styles.deleteModalActions}>
            <TouchableOpacity style={styles.deleteCancelButton} onPress={close} disabled={isDeleting}><Text style={styles.deleteCancelText}>Cancel</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.deleteConfirmButton, !canDelete && styles.disabledButton]} disabled={!canDelete} onPress={() => void submit()}>
              {isDeleting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.deleteConfirmText}>Delete permanently</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </View>;
}