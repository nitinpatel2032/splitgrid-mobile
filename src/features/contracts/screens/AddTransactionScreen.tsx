import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { currencySymbol } from '../../../utils/currency';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useAddContractTransaction } from '../hooks/useContracts';
import { createStyles } from './transaction.styles';

const EXPENSE_CATEGORIES = ['materials', 'labour', 'equipment', 'transport', 'subcontractor', 'fees', 'food', 'other'];

export default function AddTransactionScreen() {
  const params = useLocalSearchParams<{ contractId: string; type: 'received' | 'expense'; currency?: string; contractName?: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const type = params.type === 'expense' ? 'expense' : 'received';
  const currency = params.currency || 'INR';
  const addTransaction = useAddContractTransaction(params.contractId || '');
  const [amount, setAmount] = useState('');
  const [purpose, setPurpose] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [category, setCategory] = useState(type === 'expense' ? 'materials' : 'client_payment');
  const [notes, setNotes] = useState('');
  const amountValue = parseFloat(amount);
  const canSubmit = Boolean(params.contractId)
    && Number.isFinite(amountValue)
    && amountValue > 0
    && purpose.trim().length > 0
    && (type === 'received' || paidTo.trim().length > 0)
    && !addTransaction.isPending;

  const submit = () => {
    if (!canSubmit) return;
    addTransaction.mutate({
      type,
      amount: Math.round(amountValue * 100),
      purpose: purpose.trim(),
      category,
      paidTo: type === 'expense' ? paidTo.trim() : undefined,
      notes: notes.trim() || undefined,
    }, {
      onSuccess: () => router.back(),
      onError: (error) => Alert.alert('Could not record transaction', getApiErrorMessage(error, 'Please try again.')),
    });
  };

  return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <View style={styles.typeBanner}><Text style={styles.typeTitle}>{type === 'expense' ? 'Record contract spending' : 'Record money received'}</Text><Text style={styles.typeText}>{params.contractName || 'Contract'} • {type === 'expense' ? 'Track who was paid and why.' : 'Track a client payment, advance, or installment.'}</Text></View>
        <Text style={styles.label}>Amount ({currencySymbol(currency)}) *</Text>
        <TextInput style={styles.input} value={amount} onChangeText={(value) => setAmount(value.replace(/[^0-9.]/g, ''))} placeholder="0.00" placeholderTextColor={theme.textMuted} keyboardType="decimal-pad" />
        {type === 'expense' ? <><Text style={styles.label}>Paid to *</Text><TextInput style={styles.input} value={paidTo} onChangeText={setPaidTo} placeholder="Person, worker, supplier, or vendor" placeholderTextColor={theme.textMuted} maxLength={160} /></> : null}
        <Text style={styles.label}>{type === 'expense' ? 'Purpose' : 'Payment details'} *</Text>
        <TextInput style={styles.input} value={purpose} onChangeText={setPurpose} placeholder={type === 'expense' ? 'What was this spending for?' : 'Advance, milestone, final payment…'} placeholderTextColor={theme.textMuted} maxLength={240} />
        {type === 'expense' ? <><Text style={styles.label}>Category</Text><View style={styles.categories}>{EXPENSE_CATEGORIES.map((item) => <TouchableOpacity key={item} style={[styles.category, category === item && styles.categoryActive]} onPress={() => setCategory(item)}><Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>{item}</Text></TouchableOpacity>)}</View></> : null}
        <Text style={styles.label}>Notes</Text><TextInput style={[styles.input, styles.textArea]} value={notes} onChangeText={setNotes} placeholder="Optional reference or additional details" placeholderTextColor={theme.textMuted} multiline maxLength={1000} />
        <TouchableOpacity accessibilityRole="button" style={[styles.button, type === 'expense' && styles.expenseButton, !canSubmit && styles.buttonDisabled]} disabled={!canSubmit} onPress={submit}>{addTransaction.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.buttonText}>{type === 'expense' ? 'Save spending' : 'Save received amount'}</Text>}</TouchableOpacity>
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}
