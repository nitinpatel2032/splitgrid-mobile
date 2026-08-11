import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../../store/authStore';
import * as ImagePicker from 'expo-image-picker';
import { currencySymbol } from '../../../utils/currency';
import { formatDate, formatTime, parseDateTimeInput } from '../../../utils/dateTime';

import { enqueueExpense, makeClientRequestId } from '../../../services/offlineExpenseQueue';
import { EXPENSE_CATEGORIES } from '../../../constants/expenseCategories';
import { useExpenseFormData } from '../hooks/useExpenseFormData';
import type { SplitType } from '../types';
import { getApiErrorMessage } from '../../../utils/apiError';
import { getEntityId } from '../../../utils/entityId';
import { createStyles } from './add.styles';
import { ExpenseFormModals } from '../components/ExpenseFormModals';
import { ExpenseSplitConfiguration } from '../components/ExpenseSplitConfiguration';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { getExpenseFormDefaults, saveExpenseFormDefaults } from '../../../services/usabilityPreferences';
import { FirstUseHint } from '../../../ui/FirstUseHint';

export default function AddExpenseScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const paramGroupId = params.groupId as string;
  const paramExpenseId = params.expenseId as string;
  const duplicateExpenseId = params.duplicateExpenseId as string;
  const sourceExpenseId = paramExpenseId || duplicateExpenseId;

  const [selectedGroupId, setSelectedGroupId] = useState<string>(paramGroupId || '');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [splitType, setSplitType] = useState<SplitType>('EQUAL');
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState<Date>(new Date());
  const [time, setTime] = useState(formatTime(new Date()));
  const [clientRequestId] = useState(() => makeClientRequestId());
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [category, setCategory] = useState<string>('other');
  const [receiptUrl, setReceiptUrl] = useState<string>('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);

  useEffect(() => {
    if (sourceExpenseId) return;
    void getExpenseFormDefaults().then((defaults) => {
      if (!paramGroupId && defaults.groupId) setSelectedGroupId(defaults.groupId);
      if (defaults.category) setCategory(defaults.category);
      if (defaults.splitType) setSplitType(defaults.splitType);
    });
  }, [sourceExpenseId, paramGroupId]);

  // Payer and Participant selection states
  const currentUser = useAuthStore((state) => state.user);
  const currentUserId = currentUser?.id || 'u1';
  const [payerId, setPayerId] = useState<string>(currentUserId);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);

  // Exact amount splits and percentage splits states
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [percentages, setPercentages] = useState<Record<string, string>>({});

  const { groups, groupsLoading, expenseToEdit, editLoading, groupDetails } =
    useExpenseFormData(selectedGroupId, sourceExpenseId);

  const selectedGroup = groups?.find((g: any) => g._id === selectedGroupId);
  const selectedCurrency = groupDetails?.baseCurrency || selectedGroup?.baseCurrency || 'INR';
  const isSingleMemberGroup = selectedGroup ? selectedGroup.memberCount <= 1 : false;

  const members = groupDetails?.members || [];
  const parsedAmount = parseFloat(amountStr);
  const amountMinorForValidation = Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.round(parsedAmount * 100) : 0;
  const exactTotalMinor = members.reduce((sum: number, member: any) => {
    const value = parseFloat(exactAmounts[member.id] || '0');
    return sum + (Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0);
  }, 0);
  const percentageTotal = members.reduce((sum: number, member: any) => {
    const value = parseFloat(percentages[member.id] || '0');
    return sum + (Number.isFinite(value) && value > 0 ? value : 0);
  }, 0);
  const splitIsValid = splitType === 'EQUAL'
    ? selectedParticipantIds.length > 0
    : splitType === 'EXACT'
      ? amountMinorForValidation > 0 && exactTotalMinor === amountMinorForValidation
      : Math.abs(percentageTotal - 100) <= 0.01;
  const selectedDateTime = parseDateTimeInput(formatDate(date), time);
  const formIsLocked = Boolean(groupDetails?.isClosed || groupDetails?.currentUserRole === 'viewer');
  const canSubmit = Boolean(selectedGroupId)
    && description.trim().length > 0
    && amountMinorForValidation > 0
    && Boolean(payerId)
    && splitIsValid
    && Boolean(selectedDateTime)
    && !formIsLocked
    && !uploadingReceipt
    && !scanningReceipt
    && !loading;

  // Collapsed UI states
  const [showPayerOptions, setShowPayerOptions] = useState(false);
  const [showSplitOptions, setShowSplitOptions] = useState(false);

  // Re-sync default payer and participants when the group changes or loads (only if NOT editing)
  useEffect(() => {
    if (members.length > 0 && !sourceExpenseId) {
      const exists = members.find((m: any) => m.id === currentUserId);
      setPayerId(exists ? currentUserId : members[0].id);
      const groupDefault = groupDetails?.defaultSplit;
      const defaultIds = groupDefault?.participants?.map((participant: any) => String(participant.userId)) || members.map((m: any) => m.id);
      setSelectedParticipantIds(defaultIds);

      // Reset values
      setExactAmounts({});
      setPercentages(groupDefault?.method === 'percentage'
        ? Object.fromEntries(groupDefault.participants.map((participant: any) => [String(participant.userId), String(participant.value || 0)]))
        : {});
      if (groupDefault?.method === 'percentage') setSplitType('PERCENTAGE');
      else setSplitType('EQUAL');
    }
  }, [members, currentUserId, sourceExpenseId, groupDetails?.defaultSplit]);

  // Re-sync default splitType based on User Profile Settings
  useEffect(() => {
    if (currentUser?.defaultSplitMethod && !sourceExpenseId && !groupDetails?.defaultSplit) {
      const defaultMethod = currentUser.defaultSplitMethod.toUpperCase();
      if (defaultMethod === 'EQUAL' || defaultMethod === 'EXACT' || defaultMethod === 'PERCENTAGE') {
        setSplitType(defaultMethod as any);
      }
    }
  }, [currentUser, sourceExpenseId, groupDetails?.defaultSplit]);

  // Pre-populate form states if editing an existing expense
  useEffect(() => {
    if (expenseToEdit) {
      setDescription(expenseToEdit.description);
      setAmountStr((expenseToEdit.totalAmount / 100).toString());
      setSelectedGroupId(expenseToEdit.groupId || '');
      setSplitType(expenseToEdit.splitMethod.toUpperCase() as any);
      setCategory(expenseToEdit.category || 'other');
      if (expenseToEdit.receiptUrl) {
        setReceiptUrl(expenseToEdit.receiptUrl);
      }
      if (expenseToEdit.date) {
        const parsedDate = new Date(expenseToEdit.date);
        setDate(parsedDate);
        setTime(formatTime(parsedDate));
        setCalendarMonth(parsedDate);
      }
      
      const editPayer = expenseToEdit.payers?.[0]?.userId;
      if (editPayer) {
        setPayerId(getEntityId(editPayer));
      }
      
      if (expenseToEdit.participants) {
        const participantIds = expenseToEdit.participants.map(
          (p: any) => getEntityId(p.userId)
        );
        setSelectedParticipantIds(participantIds);

        // Pre-populate exact amounts and percentages
        const amtMap: Record<string, string> = {};
        const pctMap: Record<string, string> = {};
        expenseToEdit.participants.forEach((p: any) => {
          const mId = getEntityId(p.userId);
          if (expenseToEdit.splitMethod === 'exact') {
            amtMap[mId] = (p.amountOwed / 100).toString();
          } else if (expenseToEdit.splitMethod === 'percentage') {
            pctMap[mId] = (p.splitDetail || 0).toString();
          }
        });
        setExactAmounts(amtMap);
        setPercentages(pctMap);
      }
    }
  }, [expenseToEdit]);

  const handlePickReceipt = async (useCamera = false) => {
    try {
      const permissionResult = useCamera 
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        Alert.alert('Permission Denied', `We need ${useCamera ? 'camera' : 'gallery'} permissions to select a receipt.`);
        return;
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            base64: true,
            quality: 0.85,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            base64: true,
            quality: 0.85,
          });

      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset?.base64) {
        Alert.alert('Error', 'Failed to retrieve image data.');
        return;
      }

      setUploadingReceipt(true);
      const mimeType = asset.mimeType && ['image/jpeg', 'image/png', 'image/webp'].includes(asset.mimeType)
        ? asset.mimeType
        : 'image/jpeg';
      const base64Data = `data:${mimeType};base64,${asset.base64}`;

      // Upload to backend
      const { data } = await api.post('/receipts/upload', { image: base64Data });
      const uploadedUrl = data.data?.url || data.url;
      setReceiptUrl(uploadedUrl);
      setUploadingReceipt(false);

      // Run real OCR on the uploaded receipt
      setScanningReceipt(true);
      const scanResponse = await api.post('/receipts/scan', { image: base64Data }, { timeout: 120000 });
      const scan = scanResponse.data.data;

      if (scan.description && scan.description !== 'Scanned receipt') {
        setDescription(scan.description);
      }
      const amountIsReliable = typeof scan.amount === 'number'
        && scan.amount > 0
        && (scan.amountConfidence ?? 0) >= 0.7;
      if (amountIsReliable) setAmountStr(scan.amount.toFixed(2));
      if (scan.category && scan.category !== 'other') setCategory(scan.category);
      const scannedAt = new Date();
      setDate(scannedAt);
      setTime(formatTime(scannedAt));
      setScanningReceipt(false);

      const detectedAmount = typeof scan.amount === 'number' && scan.amount > 0
        ? `${currencySymbol(selectedCurrency)}${scan.amount.toFixed(2)}`
        : 'Not detected';
      const amountStatus = amountIsReliable
        ? detectedAmount
        : `${detectedAmount} — verify and enter manually`;
      const warnings = Array.isArray(scan.warnings) && scan.warnings.length
        ? `\n\n${scan.warnings.join('\n')}`
        : '';
      Alert.alert(
        amountIsReliable ? 'Receipt Scanned' : 'Check Scanned Details',
        `Merchant: ${scan.description || 'Not detected'}\n` +
        `Amount: ${amountStatus}\n` +
        `Category: ${(scan.category || 'other').toUpperCase()}\n` +
        `Text quality: ${scan.confidence || 0}%${warnings}`
      );

    } catch (err: any) {
      setUploadingReceipt(false);
      setScanningReceipt(false);
      Alert.alert('Upload Failed', getApiErrorMessage(err, 'Failed to upload receipt'));
    }
  };

  const handleReceiptPress = () => {
    Alert.alert(
      'Attach Receipt',
      'Select a receipt source:',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Take Photo 📸', onPress: () => handlePickReceipt(true) },
        { text: 'Choose from Gallery 🖼️', onPress: () => handlePickReceipt(false) },
      ]
    );
  };

  // Automatically select the first group if none was passed in route params
  useEffect(() => {
    if (!selectedGroupId && groups && groups.length > 0) {
      setSelectedGroupId(groups[0]._id);
    }
  }, [groups, selectedGroupId]);

  const handleSave = async (allowDuplicate = false) => {
    if (!selectedGroupId) {
      Alert.alert('Error', 'Please select a group first.');
      return;
    }

    const val = parseFloat(amountStr);
    if (!description.trim()) {
      Alert.alert('Error', 'Please enter a description');
      return;
    }
    if (isNaN(val) || val <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    const amountMinor = Math.round(val * 100);
    const finalPayerId = payerId || currentUserId;
    let participantsPayload: { userId: string; amountOwed: number; splitDetail?: number }[] = [];

    // Validation checks for split methods
    if (splitType === 'EQUAL') {
      if (selectedParticipantIds.length === 0) {
        Alert.alert('Error', 'Please select at least one participant to split the cost with');
        return;
      }

      const splitShare = Math.round(amountMinor / selectedParticipantIds.length);
      participantsPayload = selectedParticipantIds.map((id) => ({
        userId: id,
        amountOwed: splitShare,
      }));
    } else if (splitType === 'EXACT') {
      let sumMinor = 0;
      const parsedAmounts = members.map((m: any) => {
        const amtStr = exactAmounts[m.id] || '0';
        const parsed = parseFloat(amtStr);
        const parsedMinor = isNaN(parsed) || parsed <= 0 ? 0 : Math.round(parsed * 100);
        sumMinor += parsedMinor;
        return { userId: m.id, amountOwed: parsedMinor, splitDetail: parsedMinor };
      });

      if (sumMinor !== amountMinor) {
        Alert.alert(
          'Sum Mismatch',
          `The sum of individual amounts (${currencySymbol(selectedCurrency)}${(sumMinor / 100).toFixed(2)}) must exactly equal the total cost (${currencySymbol(selectedCurrency)}${val.toFixed(2)})`
        );
        return;
      }

      participantsPayload = parsedAmounts.filter((p: any) => p.amountOwed > 0);
    } else if (splitType === 'PERCENTAGE') {
      let sumPct = 0;
      const parsedPercentages = members.map((m: any) => {
        const pctStr = percentages[m.id] || '0';
        const parsed = parseFloat(pctStr);
        const parsedPct = isNaN(parsed) || parsed <= 0 ? 0 : parsed;
        sumPct += parsedPct;
        return { userId: m.id, pct: parsedPct };
      });

      if (Math.abs(sumPct - 100) > 0.01) {
        Alert.alert('Sum Mismatch', `The sum of percentages must equal 100% (currently: ${sumPct}%)`);
        return;
      }

      participantsPayload = parsedPercentages
        .map((p: any) => ({
          userId: p.userId,
          amountOwed: Math.round((amountMinor * p.pct) / 100),
          splitDetail: p.pct,
        }))
        .filter((p: any) => p.amountOwed > 0);
    }

    setLoading(true);

    let pendingPayload: Record<string, any> | null = null;
    try {
      const payload = {
        groupId: selectedGroupId,
        description: description.trim(),
        totalAmount: amountMinor,
        currency: selectedCurrency,
        date: selectedDateTime!.toISOString(),
        category: category,
        splitMethod: splitType.toLowerCase(),
        payers: [{ userId: finalPayerId, amountPaid: amountMinor }],
        participants: participantsPayload,
        receiptUrl: receiptUrl || undefined,
        allowDuplicate,
        clientRequestId: paramExpenseId ? undefined : clientRequestId,
      };
      pendingPayload = payload;

      if (paramExpenseId) {
        // PUT edit request
        await api.put(`/expenses/${paramExpenseId}`, payload);
        Alert.alert('Success', 'Expense updated successfully!');
      } else {
        // POST create request
        await api.post('/expenses', payload);
        Alert.alert('Success', 'Expense logged successfully!');
      }

      if (!paramExpenseId) void saveExpenseFormDefaults({ groupId: selectedGroupId, category, splitType });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['groups'] }),
        queryClient.invalidateQueries({ queryKey: ['group', selectedGroupId] }),
        queryClient.invalidateQueries({ queryKey: ['group-details', selectedGroupId] }),
        queryClient.invalidateQueries({ queryKey: ['group-balances', selectedGroupId] }),
        ...(paramExpenseId
          ? [
              queryClient.invalidateQueries({ queryKey: ['expense', paramExpenseId] }),
              queryClient.invalidateQueries({ queryKey: ['expense-to-edit', paramExpenseId] }),
            ]
          : []),
      ]);

      router.back();
    } catch (error: any) {
      if (error.response?.status === 409 && error.response?.data?.code === 'POSSIBLE_DUPLICATE') {
        Alert.alert(
          'Possible duplicate',
          'A similar expense with the same amount was added recently. Save it anyway?',
          [
            { text: 'Review', style: 'cancel' },
            { text: 'Save anyway', onPress: () => handleSave(true) },
          ],
        );
        return;
      }
      if (!error.response && !paramExpenseId && pendingPayload) {
        await enqueueExpense(pendingPayload);
        void saveExpenseFormDefaults({ groupId: selectedGroupId, category, splitType });
        Alert.alert(
          'Saved offline',
          'This expense is queued securely on this device and will sync automatically when the connection returns.',
        );
        router.back();
        return;
      }
      const errorMsg = getApiErrorMessage(error, 'Failed to save expense');
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const modalsModel = { showCalendar, setShowCalendar, calendarMonth, setCalendarMonth, date, setDate, showReceiptPreview, setShowReceiptPreview, receiptUrl, setReceiptUrl };
  const splitModel = { isSingleMemberGroup, members, showPayerOptions, setShowPayerOptions, payerId, setPayerId, currentUserId, showSplitOptions, setShowSplitOptions, splitType, setSplitType, selectedParticipantIds, setSelectedParticipantIds, amountStr, selectedCurrency, exactAmounts, setExactAmounts, percentages, setPercentages };

  if (sourceExpenseId && editLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.accent} />
        <Text style={styles.loadingText}>Fetching transaction details...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <FirstUseHint id="expense-form" title="Faster expense entry" text="Required fields are checked automatically. Your last group, category and split method are remembered." />
      <View style={styles.card}>
        {/* Select Group */}
        {!paramGroupId && !paramExpenseId && (
          <>
            <Text style={styles.label}>Select Group</Text>
            {groupsLoading ? (
              <ActivityIndicator color={theme.accent} size="small" style={{ marginBottom: 16 }} />
            ) : !groups || groups.length === 0 ? (
              <Text style={styles.noGroupText}>No groups available. Please create a group first.</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.groupPickerScroll}>
                {groups.map((g: any) => (
                  <TouchableOpacity
                    key={g._id}
                    style={[
                      styles.groupSelectItem,
                      selectedGroupId === g._id && styles.groupSelectItemActive,
                    ]}
                    onPress={() => setSelectedGroupId(g._id)}
                  >
                    <Text
                      style={[
                        styles.groupSelectText,
                        selectedGroupId === g._id && styles.groupSelectTextActive,
                      ]}
                    >
                      {g.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </>
        )}

        {groupDetails?.isClosed && (
          <View style={styles.readOnlyBanner}>
            <Text style={styles.readOnlyTitle}>This group is closed</Text>
            <Text style={styles.readOnlyText}>Reopen it from group settings before adding or editing expenses.</Text>
          </View>
        )}
        {groupDetails?.currentUserRole === 'viewer' && (
          <View style={styles.readOnlyBanner}>
            <Text style={styles.readOnlyTitle}>View-only access</Text>
            <Text style={styles.readOnlyText}>Ask the group owner to change your role before adding expenses.</Text>
          </View>
        )}

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Dinner, Train tickets, Uber"
          placeholderTextColor={theme.textMuted}
          value={description}
          onChangeText={setDescription}
        />

        <Text style={styles.label}>Total Cost ({currencySymbol(selectedCurrency)})</Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor={theme.textMuted}
          keyboardType="decimal-pad"
          value={amountStr}
          onChangeText={setAmountStr}
        />

        <Text style={styles.label}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll} contentContainerStyle={styles.categoryScrollContainer}>
          {EXPENSE_CATEGORIES.map((cat) => {
            const isSelected = category === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryBtn,
                  isSelected && styles.categoryBtnActive,
                ]}
                onPress={() => setCategory(cat.id)}
              >
                <Text
                  style={[
                    styles.categoryBtnText,
                    isSelected && styles.categoryBtnTextActive,
                  ]}
                >
                  {cat.label} {cat.icon}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>Date</Text>
        <View style={styles.dateRow}>
          <TouchableOpacity style={styles.dateSelector} onPress={() => setShowCalendar(true)}>
            <Text style={styles.dateText}>
              {formatDate(date)}
            </Text>
            <Text style={styles.calendarIcon}>📅</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={receiptUrl ? 'Open attached receipt' : 'Attach receipt'}
            style={[styles.receiptIconButton, receiptUrl && styles.receiptIconButtonAttached]}
            onPress={() => receiptUrl ? setShowReceiptPreview(true) : handleReceiptPress()}
            disabled={uploadingReceipt || scanningReceipt}
          >
            {uploadingReceipt || scanningReceipt ? (
              <ActivityIndicator color={theme.accent} size="small" />
            ) : (
              <>
                <Text style={styles.receiptIcon}>{receiptUrl ? '🧾' : '📎'}</Text>
                {receiptUrl && <View style={styles.receiptDot} />}
              </>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Time (HH:MM)</Text>
        <TextInput style={styles.input} value={time} onChangeText={(value) => setTime(value.replace(/[^0-9:]/g, '').slice(0, 5))} placeholder="HH:MM" placeholderTextColor={theme.textMuted} keyboardType="numbers-and-punctuation" maxLength={5} />

        <ExpenseFormModals model={modalsModel} />

        <ExpenseSplitConfiguration model={splitModel} />

        {!canSubmit && !loading ? (
          <Text style={styles.validationHint}>
            {!selectedGroupId ? 'Select a group to continue.'
              : !description.trim() ? 'Enter an expense description.'
              : amountMinorForValidation <= 0 ? 'Enter an amount greater than zero.'
              : !selectedDateTime ? 'Enter a valid date and time.'
              : !splitIsValid ? 'Complete the split so its total matches the expense.'
              : formIsLocked ? 'This group is read-only.'
              : 'Complete the required fields.'}
          </Text>
        ) : null}
        <TouchableOpacity
          style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
          onPress={() => handleSave()}
          disabled={!canSubmit}
        >
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.submitButtonText}>Save Expense</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
