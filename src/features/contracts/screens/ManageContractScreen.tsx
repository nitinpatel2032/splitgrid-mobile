import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { currencySymbol } from '../../../utils/currency';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useAddContractMember, useContractDetails, useRemoveContractMember, useUpdateContract, useUpdateContractMember } from '../hooks/useContracts';
import type { ContractRole, ContractStatus } from '../types';
import { createStyles } from './manage.styles';

const STATUSES: ContractStatus[] = ['draft', 'active', 'on_hold', 'completed'];
const ROLES: Array<'manager' | 'accountant' | 'viewer'> = ['manager', 'accountant', 'viewer'];

export default function ManageContractScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { data, isLoading } = useContractDetails(id);
  const updateContract = useUpdateContract(id);
  const addMember = useAddContractMember(id);
  const updateMember = useUpdateContractMember(id);
  const removeMember = useRemoveContractMember(id);
  const [name, setName] = useState(''); const [clientName, setClientName] = useState(''); const [budget, setBudget] = useState(''); const [status, setStatus] = useState<ContractStatus>('active');
  const [email, setEmail] = useState(''); const [newRole, setNewRole] = useState<'manager' | 'accountant' | 'viewer'>('viewer');
  useEffect(() => { if (data) { setName(data.name); setClientName(data.clientName); setBudget((data.budgetAmount / 100).toFixed(2)); setStatus(data.status); } }, [data]);
  if (isLoading || !data) return <View style={styles.center}><ActivityIndicator color={theme.primary} size="large" /></View>;
  const isOwner = data.currentUserRole === 'owner';
  const budgetValue = parseFloat(budget);
  const canSave = name.trim().length > 0 && clientName.trim().length > 0 && Number.isFinite(budgetValue) && budgetValue > 0 && !updateContract.isPending;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const save = () => updateContract.mutate({ name: name.trim(), clientName: clientName.trim(), budgetAmount: Math.round(budgetValue * 100), status }, { onError: (error) => Alert.alert('Update failed', getApiErrorMessage(error, 'Please try again.')) });
  const invite = () => addMember.mutate({ email: email.trim().toLowerCase(), role: newRole }, { onSuccess: () => setEmail(''), onError: (error) => Alert.alert('Could not add member', getApiErrorMessage(error, 'Please try again.')) });
  const remove = (memberId: string, memberName: string) => Alert.alert('Remove team member?', `${memberName} will lose access to this contract.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => removeMember.mutate(memberId) }]);
  return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.section}><Text style={styles.title}>Contract settings</Text><Text style={styles.subtitle}>Update the client, approved budget, or current contract status.</Text><Text style={styles.label}>Contract name</Text><TextInput style={styles.input} value={name} onChangeText={setName} placeholderTextColor={theme.textMuted} /><Text style={styles.label}>Client</Text><TextInput style={styles.input} value={clientName} onChangeText={setClientName} placeholderTextColor={theme.textMuted} /><Text style={styles.label}>Budget ({currencySymbol(data.currency)})</Text><TextInput style={styles.input} value={budget} onChangeText={(value) => setBudget(value.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholderTextColor={theme.textMuted} /><Text style={styles.label}>Status</Text><View style={styles.row}>{STATUSES.map((item) => <TouchableOpacity key={item} style={[styles.chip, status === item && styles.chipActive]} onPress={() => setStatus(item)}><Text style={[styles.chipText, status === item && styles.chipTextActive]}>{item.replace('_', ' ')}</Text></TouchableOpacity>)}</View><TouchableOpacity style={[styles.primary, !canSave && styles.disabled]} disabled={!canSave} onPress={save}>{updateContract.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.primaryText}>Save contract changes</Text>}</TouchableOpacity></View>
    <View style={styles.section}><Text style={styles.title}>Add team member</Text><Text style={styles.subtitle}>Managers can manage entries, accountants can record transactions, and viewers have read-only access.</Text><Text style={styles.label}>Registered email</Text><TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="person@example.com" placeholderTextColor={theme.textMuted} /><View style={styles.row}>{ROLES.map((item) => <TouchableOpacity key={item} style={[styles.chip, newRole === item && styles.chipActive]} onPress={() => setNewRole(item)}><Text style={[styles.chipText, newRole === item && styles.chipTextActive]}>{item}</Text></TouchableOpacity>)}</View><TouchableOpacity style={[styles.primary, (!emailValid || addMember.isPending) && styles.disabled]} disabled={!emailValid || addMember.isPending} onPress={invite}>{addMember.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.primaryText}>Add to contract</Text>}</TouchableOpacity></View>
    <View style={styles.section}><Text style={styles.title}>Contract team</Text><Text style={styles.subtitle}>{data.members.length} member{data.members.length === 1 ? '' : 's'} currently have access.</Text>{data.members.map((member) => { const user = member.userId; return <View key={member._id} style={styles.member}><View style={styles.avatar}><Text style={styles.avatarText}>{user.name?.slice(0, 1).toUpperCase() || '?'}</Text></View><View style={styles.memberCopy}><Text style={styles.memberName}>{user.name}</Text><Text style={styles.memberEmail} numberOfLines={1}>{user.email}</Text><Text style={styles.role}>{member.role}</Text>{isOwner && member.role !== 'owner' ? <View style={styles.memberActions}>{ROLES.map((role) => <TouchableOpacity key={role} style={[styles.roleButton, member.role === role && styles.roleButtonActive]} disabled={updateMember.isPending} onPress={() => updateMember.mutate({ memberId: member._id, role })}><Text style={styles.roleButtonText}>{role}</Text></TouchableOpacity>)}<TouchableOpacity style={styles.remove} disabled={removeMember.isPending} onPress={() => remove(member._id, user.name)}><Text style={styles.removeText}>Remove</Text></TouchableOpacity></View> : null}</View></View>; })}</View>
  </ScrollView></KeyboardAvoidingView>;
}
