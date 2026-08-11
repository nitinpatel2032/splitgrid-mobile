import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SUPPORTED_CURRENCIES, currencySymbol, type SupportedCurrency } from '../../../utils/currency';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useCreateContract } from '../hooks/useContracts';
import type { ContractStatus } from '../types';
import { createStyles } from './create.styles';

const STATUSES: Array<{ value: ContractStatus; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'on_hold', label: 'On hold' },
];

export default function CreateContractScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const createContract = useCreateContract();
  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState<SupportedCurrency>('INR');
  const [status, setStatus] = useState<ContractStatus>('active');
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');
  const budgetValue = parseFloat(budget);
  const canSubmit = name.trim().length > 0 && clientName.trim().length > 0 && Number.isFinite(budgetValue) && budgetValue > 0 && !createContract.isPending;

  const submit = () => {
    if (!canSubmit) return;
    createContract.mutate({
      name: name.trim(),
      clientName: clientName.trim(),
      budgetAmount: Math.round(budgetValue * 100),
      currency,
      status,
      reference: reference.trim() || undefined,
      description: description.trim() || undefined,
    }, {
      onSuccess: () => router.back(),
      onError: (error) => Alert.alert('Could not create contract', getApiErrorMessage(error, 'Please try again.')),
    });
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.intro}>Set the approved budget and party details. Payments and expenses can be recorded after creation.</Text>
          <Text style={styles.label}>Contract name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Office renovation" placeholderTextColor={theme.textMuted} maxLength={120} />
          <Text style={styles.label}>Party / Client *</Text>
          <TextInput style={styles.input} value={clientName} onChangeText={setClientName} placeholder="Person or company giving you the work" placeholderTextColor={theme.textMuted} maxLength={120} />
          <Text style={styles.label}>Approved budget *</Text>
          <TextInput style={styles.input} value={budget} onChangeText={(value) => setBudget(value.replace(/[^0-9.]/g, ''))} placeholder="0.00" placeholderTextColor={theme.textMuted} keyboardType="decimal-pad" />
          <Text style={styles.label}>Currency</Text>
          <View style={styles.row}>{SUPPORTED_CURRENCIES.map((item) => <TouchableOpacity key={item} style={[styles.choice, item === currency && styles.choiceActive]} onPress={() => setCurrency(item)}><Text style={[styles.choiceText, item === currency && styles.choiceTextActive]}>{currencySymbol(item)} {item}</Text></TouchableOpacity>)}</View>
          <Text style={styles.label}>Status</Text>
          <View style={styles.row}>{STATUSES.map((item) => <TouchableOpacity key={item.value} style={[styles.choice, item.value === status && styles.choiceActive]} onPress={() => setStatus(item.value)}><Text style={[styles.choiceText, item.value === status && styles.choiceTextActive]}>{item.label}</Text></TouchableOpacity>)}</View>
          <Text style={styles.label}>Contract reference</Text>
          <TextInput style={styles.input} value={reference} onChangeText={setReference} placeholder="PO, tender, or agreement number" placeholderTextColor={theme.textMuted} maxLength={80} />
          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="Scope and important notes" placeholderTextColor={theme.textMuted} multiline maxLength={1000} />
          <Text style={styles.helper}>{description.length}/1000</Text>
          <TouchableOpacity accessibilityRole="button" style={[styles.button, !canSubmit && styles.buttonDisabled]} disabled={!canSubmit} onPress={submit}>{createContract.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.buttonText}>Create contract</Text>}</TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
