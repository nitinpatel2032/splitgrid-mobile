import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { currencySymbol } from '../../../utils/currency';
import { formatDate, formatTime, parseDateTimeInput } from '../../../utils/dateTime';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useAddProjectTransaction, useProjectDetails, useUpdateProjectTransaction, type ProjectTransactionInput } from '../hooks/useProjects';
import { createStyles } from './transaction.styles';
import { PROJECT_SPENDING_CATEGORIES } from '../projectConstants';
import { CalendarDatePicker } from '../../../ui/CalendarDatePicker';

export default function AddTransactionScreen() {
  const params = useLocalSearchParams<{ projectId: string; transactionId?: string; type: 'received' | 'expense'; currency?: string; projectName?: string; amount?: string; purpose?: string; paidTo?: string; labourMemberId?: string; expenseKind?: 'labour' | 'other'; paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other'; date?: string; category?: string; notes?: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const type = params.type === 'expense' ? 'expense' : 'received';
  const currency = params.currency || 'INR';
  const addTransaction = useAddProjectTransaction(params.projectId || '');
  const updateTransaction = useUpdateProjectTransaction(params.projectId || '');
  const { data: project } = useProjectDetails(params.projectId || '');
  const editing = Boolean(params.transactionId);
  const pending = addTransaction.isPending || updateTransaction.isPending;
  const [amount, setAmount] = useState(params.amount ? (Number(params.amount) / 100).toFixed(2) : '');
  const [paidTo, setPaidTo] = useState(params.paidTo || '');
  const [labourMemberId, setLabourMemberId] = useState(params.labourMemberId || '');
  const [expenseKind, setExpenseKind] = useState<'labour' | 'other'>(params.expenseKind === 'labour' ? 'labour' : 'other');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other' | undefined>(params.paymentMethod);
  const [category, setCategory] = useState(params.category || (type === 'expense' ? 'materials' : 'client_payment'));
  const initialDate = params.date ? new Date(params.date) : new Date();
  const [date, setDate] = useState(formatDate(initialDate));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date(initialDate.getFullYear(), initialDate.getMonth(), 1));
  const [recordedTime] = useState(formatTime(initialDate));
  const [notes, setNotes] = useState(params.notes || '');
  const amountValue = parseFloat(amount);
  const parsedDate = parseDateTimeInput(date, recordedTime);
  const validDateTime = Boolean(parsedDate);
  const isExpense = type === 'expense';
  const selectedPayee = labourMemberId
    ? project?.labourMembers?.find((member) => member._id === labourMemberId)?.name
    : paidTo;
  const canSubmit = Boolean(params.projectId)
    && Number.isFinite(amountValue)
    && amountValue > 0
    && validDateTime
    && (type === 'received' || paidTo.trim().length > 0)
    && !pending;

  const submit = () => {
    if (!canSubmit) return;
    const input: ProjectTransactionInput = {
      type,
      amount: Math.round(amountValue * 100),
      date: parsedDate!.toISOString(),
      purpose: type === 'expense' ? category.replace(/_/g, ' ') : 'Payment received',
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

  return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={[styles.typeBanner, isExpense ? styles.expenseBanner : styles.receivedBanner]}>
        <View style={styles.typeIcon}><Ionicons name={isExpense ? 'arrow-up-outline' : 'arrow-down-outline'} size={18} color={isExpense ? theme.warning : theme.success} /></View>
        <View style={styles.typeCopy}>
          <Text style={styles.typeTitle}>{editing ? 'Edit' : 'Add'} {isExpense ? 'spending' : 'received amount'}</Text>
          <Text style={styles.typeSubtitle} numberOfLines={1}>{params.projectName || project?.name || 'Project transaction'}</Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Amount *</Text>
        <View style={styles.amountInputWrap}>
          <Text style={styles.amountCurrency}>{currencySymbol(currency)}</Text>
          <TextInput style={styles.amountInput} value={amount} onChangeText={(value) => setAmount(value.replace(/[^0-9.]/g, ''))} placeholder="0.00" placeholderTextColor={theme.textMuted} keyboardType="decimal-pad" />
        </View>
        <Text style={styles.label}>Date *</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose transaction date" style={styles.dateSelector} onPress={() => setCalendarOpen(true)}>
          <Text style={styles.dateText}>{date}</Text><Ionicons name="calendar-outline" size={20} color={theme.primary} />
        </TouchableOpacity>
        {type === 'expense' ? <>
          <Text style={styles.label}>Paid to *</Text>
          {!project?.labourMembers?.length && <Text style={styles.helper}>Add members from Manage Project, or choose Other expense.</Text>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.peopleRow} keyboardShouldPersistTaps="handled">
            {(project?.labourMembers || []).map((member) => <TouchableOpacity key={member._id} style={[styles.personChip, labourMemberId === member._id && styles.personChipActive]} onPress={() => { setPaidTo(member.name); setLabourMemberId(member._id); setExpenseKind('labour'); }}><Text style={[styles.personChipText, labourMemberId === member._id && styles.personChipTextActive]}>{member.name}</Text></TouchableOpacity>)}
            <TouchableOpacity style={[styles.personChip, !labourMemberId && paidTo === 'Other expense' && styles.personChipActive]} onPress={() => { setLabourMemberId(''); setExpenseKind('other'); setPaidTo('Other expense'); }}><Text style={[styles.personChipText, !labourMemberId && paidTo === 'Other expense' && styles.personChipTextActive]}>Other expense</Text></TouchableOpacity>
          </ScrollView>
          {selectedPayee ? <View style={styles.selectionSummary}><Ionicons name="checkmark-circle" size={17} color={theme.success} /><Text style={styles.selectionSummaryText}>{selectedPayee}</Text></View> : null}
        </> : null}
        {type === 'received' ? <><Text style={styles.label}>Payment method (optional)</Text><View style={styles.categories}><TouchableOpacity style={[styles.category, !paymentMethod && styles.categoryActive]} onPress={() => setPaymentMethod(undefined)}><Text style={[styles.categoryText, !paymentMethod && styles.categoryTextActive]}>Not specified</Text></TouchableOpacity>{(['cash', 'upi', 'bank_transfer', 'cheque', 'other'] as const).map((method) => <TouchableOpacity key={method} style={[styles.category, paymentMethod === method && styles.categoryActive]} onPress={() => setPaymentMethod(method)}><Text style={[styles.categoryText, paymentMethod === method && styles.categoryTextActive]}>{method.replace('_', ' ')}</Text></TouchableOpacity>)}</View></> : null}
        {type === 'expense' ? <><Text style={styles.label}>Category *</Text><View style={styles.categories}>{PROJECT_SPENDING_CATEGORIES.map((item) => <TouchableOpacity key={item} style={[styles.category, category === item && styles.categoryActive]} onPress={() => setCategory(item)}><Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>{item}</Text></TouchableOpacity>)}</View></> : null}
        <Text style={styles.label}>Notes (optional)</Text><TextInput style={[styles.input, styles.textArea]} value={notes} onChangeText={setNotes} placeholder="Add useful details" placeholderTextColor={theme.textMuted} multiline maxLength={1000} />
        <Text style={styles.characterCount}>{notes.length}/1000</Text>
        <TouchableOpacity accessibilityRole="button" style={[styles.button, type === 'expense' && styles.expenseButton, !canSubmit && styles.buttonDisabled]} disabled={!canSubmit} onPress={submit}>{pending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.buttonText}>{editing ? 'Save changes' : type === 'expense' ? 'Save spending' : 'Save received amount'}</Text>}</TouchableOpacity>
      </View>
    </ScrollView>
    <CalendarDatePicker
      visible={calendarOpen}
      value={parsedDate || initialDate}
      month={calendarMonth}
      onChangeMonth={setCalendarMonth}
      onClose={() => setCalendarOpen(false)}
      onSelect={(selected) => { setDate(formatDate(selected)); setCalendarOpen(false); }}
    />
  </KeyboardAvoidingView>;
}
