import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { currencySymbol } from '../../../utils/currency';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useAddContractLabourMember, useAddContractMember, useContractDetails, useDeleteContract, useRemoveContractLabourMember, useRemoveContractMember, useRenameContractLabourMember, useUpdateContract, useUpdateContractMember } from '../hooks/useContracts';
import type { ContractStatus } from '../types';
import { createStyles } from './manage.styles';

const STATUSES: ContractStatus[] = ['draft', 'active', 'on_hold', 'completed'];
const ROLES = ['manager', 'accountant', 'viewer'] as const;

export default function ManageContractScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { data, isLoading } = useContractDetails(id);
  const updateContract = useUpdateContract(id);
  const addMember = useAddContractMember(id);
  const updateMember = useUpdateContractMember(id);
  const removeMember = useRemoveContractMember(id);
  const deleteContract = useDeleteContract(id);
  const addLabourMember = useAddContractLabourMember(id);
  const renameLabourMember = useRenameContractLabourMember(id);
  const removeLabourMember = useRemoveContractLabourMember(id);
  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [budget, setBudget] = useState('');
  const [status, setStatus] = useState<ContractStatus>('active');
  const [email, setEmail] = useState('');
  const [newRole, setNewRole] = useState<(typeof ROLES)[number]>('viewer');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [labourMemberName, setLabourMemberName] = useState('');
  const [editingLabourMemberId, setEditingLabourMemberId] = useState<string | null>(null);
  const [editingLabourMemberName, setEditingLabourMemberName] = useState('');

  useEffect(() => {
    if (!data) return;
    setName(data.name);
    setClientName(data.clientName);
    setBudget((data.budgetAmount / 100).toFixed(2));
    setStatus(data.status);
  }, [data]);

  if (isLoading || !data) return <View style={styles.center}><ActivityIndicator color={theme.primary} size="large" /></View>;

  const isOwner = data.currentUserRole === 'owner';
  const canManage = data.currentUserRole === 'owner' || data.currentUserRole === 'manager';
  const budgetValue = parseFloat(budget);
  const canSave = name.trim().length > 0 && clientName.trim().length > 0 && Number.isFinite(budgetValue) && budgetValue > 0 && !updateContract.isPending;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const save = () => updateContract.mutate({ name: name.trim(), clientName: clientName.trim(), budgetAmount: Math.round(budgetValue * 100), status }, { onError: (error) => Alert.alert('Update failed', getApiErrorMessage(error, 'Please try again.')) });
  const invite = () => addMember.mutate({ email: email.trim().toLowerCase(), role: newRole }, { onSuccess: () => setEmail(''), onError: (error) => Alert.alert('Could not add member', getApiErrorMessage(error, 'Please try again.')) });
  const remove = (memberId: string, memberName: string) => Alert.alert('Remove team member?', memberName + ' will lose access to this contract.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => removeMember.mutate(memberId) }]);

  return <>
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.section}>
          <Text style={styles.title}>Contract settings</Text><Text style={styles.subtitle}>Update the party / client, approved budget, or contract status.</Text>
          <Text style={styles.label}>Contract name</Text><TextInput style={styles.input} value={name} onChangeText={setName} placeholderTextColor={theme.textMuted} />
          <Text style={styles.label}>Party / Client</Text><TextInput style={styles.input} value={clientName} onChangeText={setClientName} placeholderTextColor={theme.textMuted} />
          <Text style={styles.label}>Budget ({currencySymbol(data.currency)})</Text><TextInput style={styles.input} value={budget} onChangeText={(value) => setBudget(value.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholderTextColor={theme.textMuted} />
          <Text style={styles.label}>Status</Text><View style={styles.row}>{STATUSES.map((item) => <TouchableOpacity key={item} style={[styles.chip, status === item && styles.chipActive]} onPress={() => setStatus(item)}><Text style={[styles.chipText, status === item && styles.chipTextActive]}>{item.replace('_', ' ')}</Text></TouchableOpacity>)}</View>
          <TouchableOpacity style={[styles.primary, !canSave && styles.disabled]} disabled={!canSave} onPress={save}>{updateContract.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.primaryText}>Save contract changes</Text>}</TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.title}>Add app collaborator</Text><Text style={styles.subtitle}>Managers manage entries, accountants record transactions, and viewers have read-only access.</Text>
          <Text style={styles.label}>Registered email</Text><TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="person@example.com" placeholderTextColor={theme.textMuted} />
          <View style={styles.row}>{ROLES.map((item) => <TouchableOpacity key={item} style={[styles.chip, newRole === item && styles.chipActive]} onPress={() => setNewRole(item)}><Text style={[styles.chipText, newRole === item && styles.chipTextActive]}>{item}</Text></TouchableOpacity>)}</View>
          <TouchableOpacity style={[styles.primary, (!emailValid || addMember.isPending) && styles.disabled]} disabled={!emailValid || addMember.isPending} onPress={invite}>{addMember.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.primaryText}>Add to contract</Text>}</TouchableOpacity>
        </View>

        {canManage ? <View style={styles.section}>
          <Text style={styles.title}>Labour members</Text>
          <Text style={styles.subtitle}>Add labour names used only for payment records. Labour members never receive login access.</Text>
          <View style={styles.inlineForm}><TextInput style={[styles.input, styles.inlineInput]} value={labourMemberName} onChangeText={setLabourMemberName} placeholder="Labour member name" placeholderTextColor={theme.textMuted} maxLength={80} /><TouchableOpacity style={[styles.primary, styles.inlineButton, (!labourMemberName.trim() || addLabourMember.isPending) && styles.disabled]} disabled={!labourMemberName.trim() || addLabourMember.isPending} onPress={() => addLabourMember.mutate(labourMemberName.trim(), { onSuccess: () => setLabourMemberName(''), onError: (error) => Alert.alert('Could not add person', getApiErrorMessage(error, 'Please try again.')) })}>{addLabourMember.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.primaryText}>Add</Text>}</TouchableOpacity></View>
          {(data.labourMembers || []).map((labourMember) => <View key={labourMember._id} style={styles.member}>{editingLabourMemberId === labourMember._id ? <><TextInput style={[styles.input, styles.inlineInput]} value={editingLabourMemberName} onChangeText={setEditingLabourMemberName} placeholderTextColor={theme.textMuted} /><TouchableOpacity style={styles.roleButton} disabled={!editingLabourMemberName.trim() || renameLabourMember.isPending} onPress={() => renameLabourMember.mutate({ labourMemberId: labourMember._id, name: editingLabourMemberName.trim() }, { onSuccess: () => setEditingLabourMemberId(null) })}><Text style={styles.roleButtonText}>Save</Text></TouchableOpacity></> : <><View style={styles.avatar}><Text style={styles.avatarText}>{labourMember.name.slice(0, 1).toUpperCase()}</Text></View><View style={styles.memberCopy}><Text style={styles.memberName}>{labourMember.name}</Text><Text style={styles.memberEmail}>No account access</Text></View><TouchableOpacity style={styles.roleButton} onPress={() => { setEditingLabourMemberId(labourMember._id); setEditingLabourMemberName(labourMember.name); }}><Text style={styles.roleButtonText}>Rename</Text></TouchableOpacity><TouchableOpacity style={styles.remove} onPress={() => Alert.alert('Remove labour member?', 'Existing transaction labels will remain in the ledger.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => removeLabourMember.mutate(labourMember._id) }])}><Text style={styles.removeText}>Remove</Text></TouchableOpacity></>}</View>)}
          {!data.labourMembers?.length ? <Text style={styles.memberEmail}>No labour members added yet.</Text> : null}
        </View> : null}
        <View style={styles.section}>
          <Text style={styles.title}>App access team</Text><Text style={styles.subtitle}>{data.members.length} member{data.members.length === 1 ? '' : 's'} currently have access.</Text>
          {data.members.map((member) => { const user = member.userId; return <View key={member._id} style={styles.member}><View style={styles.avatar}><Text style={styles.avatarText}>{user.name?.slice(0, 1).toUpperCase() || '?'}</Text></View><View style={styles.memberCopy}><Text style={styles.memberName}>{user.name}</Text><Text style={styles.memberEmail} numberOfLines={1}>{user.email}</Text><Text style={styles.role}>{member.role}</Text>{isOwner && member.role !== 'owner' ? <View style={styles.memberActions}>{ROLES.map((role) => <TouchableOpacity key={role} style={[styles.roleButton, member.role === role && styles.roleButtonActive]} disabled={updateMember.isPending} onPress={() => updateMember.mutate({ memberId: member._id, role })}><Text style={styles.roleButtonText}>{role}</Text></TouchableOpacity>)}<TouchableOpacity style={styles.remove} disabled={removeMember.isPending} onPress={() => remove(member._id, user.name)}><Text style={styles.removeText}>Remove</Text></TouchableOpacity></View> : null}</View></View>; })}
        </View>

        {isOwner ? <View style={styles.dangerSection}><Text style={styles.dangerTitle}>Delete contract</Text><Text style={styles.subtitle}>Permanently removes this contract, its team and every transaction.</Text><TouchableOpacity style={styles.deleteContractButton} onPress={() => setDeleteOpen(true)}><Text style={styles.deleteContractText}>Delete contract permanently</Text></TouchableOpacity></View> : null}
      </ScrollView>
    </KeyboardAvoidingView>

    <Modal visible={deleteOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={() => !deleteContract.isPending && setDeleteOpen(false)}>
      <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><View style={styles.modalCard}>
        <Text style={styles.dangerTitle}>Delete contract permanently?</Text>
        <Text style={styles.modalText}>All team access and transaction history will be deleted. This cannot be undone.</Text>
        <Text style={styles.label}>Type {data.name} to confirm</Text>
        <TextInput style={styles.input} value={deleteConfirmation} onChangeText={setDeleteConfirmation} placeholder={data.name} placeholderTextColor={theme.textMuted} editable={!deleteContract.isPending} />
        <View style={styles.modalActions}>
          <TouchableOpacity style={styles.cancelButton} disabled={deleteContract.isPending} onPress={() => { setDeleteOpen(false); setDeleteConfirmation(''); }}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.confirmDeleteButton, deleteConfirmation !== data.name && styles.disabled]} disabled={deleteConfirmation !== data.name || deleteContract.isPending} onPress={() => deleteContract.mutate(deleteConfirmation, { onSuccess: () => router.replace('/(tabs)/contracts'), onError: (error) => Alert.alert('Deletion failed', getApiErrorMessage(error, 'Please try again.')) })}>{deleteContract.isPending ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.confirmDeleteText}>Delete forever</Text>}</TouchableOpacity>
        </View>
      </View></KeyboardAvoidingView>
    </Modal>
  </>;
}