import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { currencySymbol } from '../../../utils/currency';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useAddProjectLabourMember, useAddProjectMember, useProjectDetails, useDeleteProject, useRemoveProjectLabourMember, useRemoveProjectMember, useRenameProjectLabourMember, useUpdateProject, useUpdateProjectMember } from '../hooks/useProjects';
import { simpleProjectStatus, type SimpleProjectStatus } from '../projectStatus';
import { createStyles } from './manage.styles';

const STATUSES: SimpleProjectStatus[] = ['active', 'completed'];
const ROLES = ['manager', 'accountant', 'viewer'] as const;

export default function ManageProjectScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { data, isLoading } = useProjectDetails(id);
  const updateProject = useUpdateProject(id);
  const addMember = useAddProjectMember(id);
  const updateMember = useUpdateProjectMember(id);
  const removeMember = useRemoveProjectMember(id);
  const deleteProject = useDeleteProject(id);
  const addLabourMember = useAddProjectLabourMember(id);
  const renameLabourMember = useRenameProjectLabourMember(id);
  const removeLabourMember = useRemoveProjectLabourMember(id);
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [status, setStatus] = useState<SimpleProjectStatus>('active');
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
    setBudget(data.budgetAmount > 0 ? (data.budgetAmount / 100).toFixed(2) : '');
    setStatus(simpleProjectStatus(data.status));
  }, [data]);

  if (isLoading || !data) return <View style={styles.center}><ActivityIndicator color={theme.primary} size="large" /></View>;

  const isOwner = data.currentUserRole === 'owner';
  const canManage = data.currentUserRole === 'owner' || data.currentUserRole === 'manager';
  const budgetValue = parseFloat(budget);
  const budgetValid = !budget.trim() || (Number.isFinite(budgetValue) && budgetValue >= 0);
  const canSave = name.trim().length > 0 && budgetValid && !updateProject.isPending;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const save = () => updateProject.mutate({ name: name.trim(), budgetAmount: budget.trim() ? Math.round(budgetValue * 100) : 0, status }, { onError: (error) => Alert.alert('Update failed', getApiErrorMessage(error, 'Please try again.')) });
  const invite = () => addMember.mutate({ email: email.trim().toLowerCase(), role: newRole }, { onSuccess: () => setEmail(''), onError: (error) => Alert.alert('Could not add member', getApiErrorMessage(error, 'Please try again.')) });
  const remove = (memberId: string, memberName: string) => Alert.alert('Remove team member?', memberName + ' will lose access to this project.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => removeMember.mutate(memberId) }]);
  const cancelRename = () => { setEditingLabourMemberId(null); setEditingLabourMemberName(''); };

  return <>
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.section}>
          <Text style={styles.title}>Project settings</Text><Text style={styles.subtitle}>Update the project name, optional budget, or completion status.</Text>
          <Text style={styles.label}>Project name</Text><TextInput style={styles.input} value={name} onChangeText={setName} placeholderTextColor={theme.textMuted} />
          <Text style={styles.label}>Budget - optional ({currencySymbol(data.currency)})</Text><TextInput style={styles.input} value={budget} onChangeText={(value) => setBudget(value.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholderTextColor={theme.textMuted} />
          <Text style={styles.label}>Status</Text><View style={styles.row}>{STATUSES.map((item) => <TouchableOpacity key={item} style={[styles.chip, status === item && styles.chipActive]} onPress={() => setStatus(item)}><Text style={[styles.chipText, status === item && styles.chipTextActive]}>{item.replace('_', ' ')}</Text></TouchableOpacity>)}</View>
          <TouchableOpacity style={[styles.primary, !canSave && styles.disabled]} disabled={!canSave} onPress={save}>{updateProject.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.primaryText}>Save project changes</Text>}</TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.title}>Give access (optional)</Text>
          <Text style={styles.label}>Registered email</Text><TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="person@example.com" placeholderTextColor={theme.textMuted} />
          <View style={styles.row}>{ROLES.map((item) => <TouchableOpacity key={item} style={[styles.chip, newRole === item && styles.chipActive]} onPress={() => setNewRole(item)}><Text style={[styles.chipText, newRole === item && styles.chipTextActive]}>{item}</Text></TouchableOpacity>)}</View>
          <TouchableOpacity style={[styles.primary, (!emailValid || addMember.isPending) && styles.disabled]} disabled={!emailValid || addMember.isPending} onPress={invite}>{addMember.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.primaryText}>Add to project</Text>}</TouchableOpacity>
        </View>

        {canManage ? <View style={styles.section}>
          <Text style={styles.title}>Members</Text>
          <Text style={styles.subtitle}>Simple names for recording payments and expenses. No account is created.</Text>
          <View style={styles.inlineForm}><TextInput style={[styles.input, styles.inlineInput]} value={labourMemberName} onChangeText={setLabourMemberName} placeholder="Member name" placeholderTextColor={theme.textMuted} maxLength={80} /><TouchableOpacity style={[styles.primary, styles.inlineButton, (!labourMemberName.trim() || addLabourMember.isPending) && styles.disabled]} disabled={!labourMemberName.trim() || addLabourMember.isPending} onPress={() => addLabourMember.mutate(labourMemberName.trim(), { onSuccess: () => setLabourMemberName(''), onError: (error) => Alert.alert('Could not add person', getApiErrorMessage(error, 'Please try again.')) })}>{addLabourMember.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.primaryText}>Add</Text>}</TouchableOpacity></View>
          {(data.labourMembers || []).map((labourMember) => <View key={labourMember._id} style={[styles.member, editingLabourMemberId === labourMember._id && styles.editingMember]}>{editingLabourMemberId === labourMember._id ? <View style={styles.memberEdit}><Text style={styles.editLabel}>Rename member</Text><TextInput style={styles.editMemberInput} value={editingLabourMemberName} onChangeText={setEditingLabourMemberName} placeholder="Member name" placeholderTextColor={theme.textMuted} autoFocus selectTextOnFocus maxLength={80} editable={!renameLabourMember.isPending} /><View style={styles.editActions}><TouchableOpacity style={styles.editCancelButton} disabled={renameLabourMember.isPending} onPress={cancelRename}><Text style={styles.editCancelText}>Cancel</Text></TouchableOpacity><TouchableOpacity style={[styles.editSaveButton, (!editingLabourMemberName.trim() || renameLabourMember.isPending) && styles.disabled]} disabled={!editingLabourMemberName.trim() || renameLabourMember.isPending} onPress={() => renameLabourMember.mutate({ labourMemberId: labourMember._id, name: editingLabourMemberName.trim() }, { onSuccess: cancelRename, onError: (error) => Alert.alert('Could not rename member', getApiErrorMessage(error, 'Please try again.')) })}>{renameLabourMember.isPending ? <ActivityIndicator color={theme.white} size="small" /> : <Text style={styles.editSaveText}>Save changes</Text>}</TouchableOpacity></View></View> : <><View style={styles.avatar}><Text style={styles.avatarText}>{labourMember.name.slice(0, 1).toUpperCase()}</Text></View><View style={styles.memberCopy}><Text style={styles.memberName}>{labourMember.name}</Text><Text style={styles.memberEmail}>No account access</Text><TouchableOpacity onPress={() => router.push({ pathname: '/(project)/transactions', params: { id, currency: data.currency, role: data.currentUserRole, name: data.name, person: labourMember.name } })}><Text style={styles.roleButtonText}>View payment history</Text></TouchableOpacity></View><View style={styles.memberRowActions}><TouchableOpacity style={styles.roleButton} onPress={() => { setEditingLabourMemberId(labourMember._id); setEditingLabourMemberName(labourMember.name); }}><Text style={styles.roleButtonText}>Rename</Text></TouchableOpacity><TouchableOpacity style={styles.remove} onPress={() => Alert.alert('Remove member?', 'Existing transaction labels will remain in the ledger.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => removeLabourMember.mutate(labourMember._id) }])}><Text style={styles.removeText}>Remove</Text></TouchableOpacity></View></>}</View>)}
          {!data.labourMembers?.length ? <Text style={styles.memberEmail}>No members added yet.</Text> : null}
        </View> : null}
        <View style={styles.section}>
          <Text style={styles.title}>Member with access</Text><Text style={styles.subtitle}>{data.members.length} member{data.members.length === 1 ? '' : 's'} can open this project.</Text>
          {data.members.map((member) => { const user = member.userId; return <View key={member._id} style={styles.member}><View style={styles.avatar}><Text style={styles.avatarText}>{user.name?.slice(0, 1).toUpperCase() || '?'}</Text></View><View style={styles.memberCopy}><Text style={styles.memberName}>{user.name}</Text><Text style={styles.memberEmail} numberOfLines={1}>{user.email}</Text><Text style={styles.role}>{member.role}</Text>{isOwner && member.role !== 'owner' ? <View style={styles.memberActions}>{ROLES.map((role) => <TouchableOpacity key={role} style={[styles.roleButton, member.role === role && styles.roleButtonActive]} disabled={updateMember.isPending} onPress={() => updateMember.mutate({ memberId: member._id, role })}><Text style={styles.roleButtonText}>{role}</Text></TouchableOpacity>)}<TouchableOpacity style={styles.remove} disabled={removeMember.isPending} onPress={() => remove(member._id, user.name)}><Text style={styles.removeText}>Remove</Text></TouchableOpacity></View> : null}</View></View>; })}
        </View>

        {isOwner ? <View style={styles.dangerSection}><Text style={styles.dangerTitle}>Delete project</Text><Text style={styles.subtitle}>Permanently removes this project, its team and every transaction.</Text><TouchableOpacity style={styles.deleteProjectButton} onPress={() => setDeleteOpen(true)}><Text style={styles.deleteProjectText}>Delete project permanently</Text></TouchableOpacity></View> : null}
      </ScrollView>
    </KeyboardAvoidingView>

    <Modal visible={deleteOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={() => !deleteProject.isPending && setDeleteOpen(false)}>
      <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><View style={styles.modalCard}>
        <Text style={styles.dangerTitle}>Delete project permanently?</Text>
        <Text style={styles.modalText}>All team access and transaction history will be deleted. This cannot be undone.</Text>
        <Text style={styles.label}>Type exactly (case-sensitive):</Text>
        <Text style={styles.confirmationValue}>{data.name}</Text>
        <TextInput style={styles.input} value={deleteConfirmation} onChangeText={setDeleteConfirmation} placeholder={data.name} placeholderTextColor={theme.textMuted} editable={!deleteProject.isPending} />
        <View style={styles.modalActions}>
          <TouchableOpacity style={styles.cancelButton} disabled={deleteProject.isPending} onPress={() => { setDeleteOpen(false); setDeleteConfirmation(''); }}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.confirmDeleteButton, deleteConfirmation !== data.name && styles.disabled]} disabled={deleteConfirmation !== data.name || deleteProject.isPending} onPress={() => deleteProject.mutate(deleteConfirmation, { onSuccess: () => router.replace('/(tabs)/projects'), onError: (error) => Alert.alert('Deletion failed', getApiErrorMessage(error, 'Please try again.')) })}>{deleteProject.isPending ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.confirmDeleteText}>Delete forever</Text>}</TouchableOpacity>
        </View>
      </View></KeyboardAvoidingView>
    </Modal>
  </>;
}
