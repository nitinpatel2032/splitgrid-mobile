import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { createStyles } from '../screens/[id].styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

type GroupRole = 'admin' | 'member' | 'viewer';

export function MemberRoleModal({ member, pending, onClose, onSelect }: {
  member: any | null;
  pending: boolean;
  onClose: () => void;
  onSelect: (role: GroupRole) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Modal visible={!!member} transparent animationType="fade" onRequestClose={() => !pending && onClose()}>
      <TouchableOpacity activeOpacity={1} style={styles.modalBackdrop} onPress={() => !pending && onClose()}>
        <View style={styles.roleModal} onStartShouldSetResponder={() => true}>
          <View style={styles.modalHandle} />
          <View style={styles.roleModalHeader}>
            <View style={styles.roleModalIcon}><Text style={styles.roleModalIconText}>👤</Text></View>
            <View style={styles.roleModalHeaderText}>
              <Text style={styles.roleModalEyebrow}>GROUP MEMBER</Text>
              <Text style={styles.roleModalTitle}>Role for {member?.name}</Text>
            </View>
          </View>
          <Text style={styles.roleModalDescription}>Admins manage the group, members can add expenses, and view-only members cannot change financial data.</Text>
          {(['admin', 'member', 'viewer'] as const).map((role) => {
            const active = member?.role === role;
            const title = role === 'viewer' ? 'View only' : role.charAt(0).toUpperCase() + role.slice(1);
            const description = role === 'admin' ? 'Manage members and group settings' : role === 'member' ? 'Add and manage their expenses' : 'Read-only access to group data';
            return (
              <TouchableOpacity key={role} style={[styles.roleOption, active && styles.roleOptionActive]} disabled={pending} onPress={() => onSelect(role)}>
                <View style={[styles.roleOptionIcon, active && styles.roleOptionIconActive]}><Text style={styles.roleOptionIconText}>{role[0].toUpperCase()}</Text></View>
                <View style={styles.roleOptionTextBlock}>
                  <Text style={[styles.roleOptionTitle, active && styles.roleOptionTitleActive]}>{title}</Text>
                  <Text style={styles.roleOptionDescription}>{description}</Text>
                </View>
                {active && <Text style={styles.roleSelectedMark}>✓</Text>}
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity style={styles.roleCancelButton} disabled={pending} onPress={onClose}><Text style={styles.roleCancelText}>Close</Text></TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

export function PermanentDeleteGroupModal({ visible, groupName, confirmation, pending, onConfirmationChange, onCancel, onDelete }: {
  visible: boolean;
  groupName: string;
  confirmation: string;
  pending: boolean;
  onConfirmationChange: (value: string) => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const confirmed = confirmation === groupName;
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => !pending && onCancel()}>
      <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.permanentDeleteModal}>
          <Text style={styles.permanentDeleteTitle}>Permanently delete group?</Text>
          <Text style={styles.permanentDeleteWarning}>This cannot be undone. All expenses, settlements, comments, invitations, members and activity for this group will be removed from the database.</Text>
          <Text style={styles.confirmationLabel}>Type exactly (case-sensitive):</Text>
          <Text style={styles.confirmationName}>{groupName}</Text>
          <TextInput style={styles.confirmationInput} value={confirmation} onChangeText={onConfirmationChange} placeholder={groupName} placeholderTextColor={theme.textMuted} autoCapitalize="none" autoCorrect={false} editable={!pending} />
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalCancelButton} disabled={pending} onPress={onCancel}><Text style={styles.modalCancelText}>Cancel</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.modalDeleteButton, !confirmed && styles.modalDeleteButtonDisabled]} disabled={!confirmed || pending} onPress={onDelete}>
              {pending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.modalDeleteText}>Delete forever</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
