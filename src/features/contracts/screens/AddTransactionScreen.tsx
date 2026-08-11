import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { currencySymbol } from '../../../utils/currency';
import { formatDate, formatTime, parseDateTimeInput } from '../../../utils/dateTime';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useAddContractTransaction, useContractDetails, useUpdateContractTransaction, type ContractTransactionInput } from '../hooks/useContracts';
import { createStyles } from './transaction.styles';
import { CONTRACT_SPENDING_CATEGORIES } from '../constants';

const EXPENSE_CATEGORIES = ['materials', 'labour', 'equipment', 'transport', 'subcontractor', 'fees', 'food', 'other'];

export default function AddTransactionScreen() {
  const params = useLocalSearchParams<{ contractId: string; transactionId?: string; type: 'received' | 'expense'; currency?: string; contractName?: string; amount?: string; purpose?: string; paidTo?: string; labourMemberId?: string; expenseKind?: 'labour' | 'other'; paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other'; date?: string; category?: string; notes?: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const type = params.type === 'expense' ? 'expense' : 'received';
  const currency = params.currency || 'INR';
  const addTransaction = useAddContractTransaction(params.contractId || '');
  const updateTransaction = useUpdateContractTransaction(params.contractId || '');
  const { data: contract } = useContractDetails(params.contractId || '');
  const editing = Boolean(params.transactionId);
  const pending = addTransaction.isPending || updateTransaction.isPending;
  const [amount, setAmount] = useState(params.amount ? (Number(params.amount) / 100).toFixed(2) : '');
  const [purpose, setPurpose] = useState(params.purpose || '');
  const [paidTo, setPaidTo] = useState(params.paidTo || '');
  const [labourMemberId, setLabourMemberId] = useState(params.labourMemberId || '');
  const [expenseKind, setExpenseKind] = useState<'labour' | 'other'>(params.expenseKind === 'labour' ? 'labour' : 'other');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other'>(params.paymentMethod || 'cash');
  const [category, setCategory] = useState(params.category || (type === 'expense' ? 'materials' : 'client_payment'));
  const initialDate = params.date ? new Date(params.date) : new Date();
  const [date, setDate] = useState(formatDate(initialDate));
  const [time, setTime] = useState(formatTime(initialDate));
  const [notes, setNotes] = useState(params.notes || '');
  const amountValue = parseFloat(amount);
  const parsedDate = parseDateTimeInput(date, time);
  const validDateTime = Boolean(parsedDate);
  const canSubmit = Boolean(params.contractId)
    && Number.isFinite(amountValue)
    && amountValue > 0
    && purpose.trim().length > 0
    && validDateTime
    && (type === 'received' || paidTo.trim().length > 0)
    && !pending;

  const submit = () => {
    if (!canSubmit) return;
    const input: ContractTransactionInput = {
      type,
      amount: Math.round(amountValue * 100),
      date: parsedDate!.toISOString(),
      purpose: purpose.trim(),
      category,
      paidTo: type === 'expense' ? paidTo.trim() : undefined,
      labourMemberId: type === 'expense' && labourMemberId ? labourMemberId : undefined,
      expenseKind: type === 'expense' ? expenseKind : undefined,
      paymentMethod: type === 'received' ? paymentMethod : undefined,
      notes: notes.trim() || undefined,
    };
    const options = {
      onSuccess: () => router.back(),
      onError: (error: unknown) => Alert.alert('Could not record transaction', getApiErrorMessage(error, 'Please try again.')),
    };
    if (editing && params.transactionId) updateTransaction.mutate({ transactionId: params.transactionId, input }, options);
    else addTransaction.mutate(input, options);
  };

  return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <View style={styles.typeBanner}><Text style={styles.typeTitle}>{editing ? `Edit ${type === 'expense' ? 'spending' : 'received amount'}` : type === 'expense' ? 'Spending' : 'Receive'}</Text><Text style={styles.typeText}>{params.contractName || 'Contract'} · {type === 'expense' ? 'Track who was paid and why.' : 'Track a party payment, advance, or installment.'}</Text></View>
        <Text style={styles.label}>Amount ({currencySymbol(currency)}) *</Text>
        <TextInput style={styles.input} value={amount} onChangeText={(value) => setAmount(value.replace(/[^0-9.]/g, ''))} placeholder="0.00" placeholderTextColor={theme.textMuted} keyboardType="decimal-pad" />
        <Text style={styles.label}>Date (DD-MM-YYYY) *</Text>
        <TextInput style={styles.input} value={date} onChangeText={(value) => setDate(value.replace(/[^0-9-]/g, '').slice(0, 10))} placeholder="DD-MM-YYYY" placeholderTextColor={theme.textMuted} keyboardType="numbers-and-punctuation" maxLength={10} />
        <Text style={styles.label}>Time (HH:MM) *</Text>
        <TextInput style={styles.input} value={time} onChangeText={(value) => setTime(value.replace(/[^0-9:]/g, '').slice(0, 5))} placeholder="HH:MM" placeholderTextColor={theme.textMuted} keyboardType="numbers-and-punctuation" maxLength={5} />
        {type === 'expense' ? <>
          <Text style={styles.label}>Paid to *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.peopleRow} keyboardShouldPersistTaps="handled">
            {(contract?.labourMembers || []).map((member) => <TouchableOpacity key={member._id} style={[styles.personChip, labourMemberId === member._id && styles.personChipActive]} onPress={() => { setPaidTo(member.name); setLabourMemberId(member._id); setExpenseKind('labour'); }}><Text style={[styles.personChipText, labourMemberId === member._id && styles.personChipTextActive]}>{member.name}</Text></TouchableOpacity>)}
            <TouchableOpacity style={[styles.personChip, !labourMemberId && styles.personChipActive]} onPress={() => { setLabourMemberId(''); setExpenseKind('other'); setPaidTo(''); }}><Text style={[styles.personChipText, !labourMemberId && styles.personChipTextActive]}>Other expense/payee</Text></TouchableOpacity>
          </ScrollView>          <TextInput style={styles.input} value={paidTo} onChangeText={(value) => { setPaidTo(value); setLabourMemberId(''); setExpenseKind('other'); }} placeholder="Select above or enter another person/vendor" placeholderTextColor={theme.textMuted} maxLength={160} />
        </> : null}
        {type === 'received' ? <><Text style={styles.label}>Payment method *</Text><View style={styles.categories}>{(['cash', 'upi', 'bank_transfer', 'cheque', 'other'] as const).map((method) => <TouchableOpacity key={method} style={[styles.category, paymentMethod === method && styles.categoryActive]} onPress={() => setPaymentMethod(method)}><Text style={[styles.categoryText, paymentMethod === method && styles.categoryTextActive]}>{method.replace('_', ' ')}</Text></TouchableOpacity>)}</View></> : null}        <Text style={styles.label}>{type === 'expense' ? 'Purpose' : 'Payment details'} *</Text>
        <TextInput style={styles.input} value={purpose} onChangeText={setPurpose} placeholder={type === 'expense' ? 'What was this spending for?' : 'Advance, milestone, final payment…'} placeholderTextColor={theme.textMuted} maxLength={240} />


        {type === 'expense' ? <><Text style={styles.label}>Category</Text><View style={styles.categories}>{CONTRACT_SPENDING_CATEGORIES.map((item) => <TouchableOpacity key={item} style={[styles.category, category === item && styles.categoryActive]} onPress={() => setCategory(item)}><Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>{item}</Text></TouchableOpacity>)}</View></> : null}
        <Text style={styles.label}>Notes</Text><TextInput style={[styles.input, styles.textArea]} value={notes} onChangeText={setNotes} placeholder="Optional reference or additional details" placeholderTextColor={theme.textMuted} multiline maxLength={1000} />
        <TouchableOpacity accessibilityRole="button" style={[styles.button, type === 'expense' && styles.expenseButton, !canSubmit && styles.buttonDisabled]} disabled={!canSubmit} onPress={submit}>{pending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.buttonText}>{editing ? 'Save changes' : type === 'expense' ? 'Save spending' : 'Save received amount'}</Text>}</TouchableOpacity>
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}
