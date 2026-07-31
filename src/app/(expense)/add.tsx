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
  Modal,
  Image,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, authenticatedImageSource } from '../../services/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import * as ImagePicker from 'expo-image-picker';
import { currencySymbol } from '../../utils/currency';
import { THEME } from '../../ui/theme';
import { useCreateExpenseTemplate, useDeleteExpenseTemplate } from '../../hooks/useExpenses';
import { enqueueExpense, makeClientRequestId } from '../../services/offlineExpenseQueue';
import { readOfflineCache, writeOfflineCache } from '../../services/offlineCache';

const nextRepeatDate = (from: Date, frequency: 'weekly' | 'fortnightly' | 'monthly' | 'yearly') => {
  const next = new Date(from);
  if (frequency === 'weekly') next.setDate(next.getDate() + 7);
  if (frequency === 'fortnightly') next.setDate(next.getDate() + 14);
  if (frequency === 'monthly') {
    const day = next.getDate();
    next.setDate(1);
    next.setMonth(next.getMonth() + 1);
    next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
  }
  if (frequency === 'yearly') {
    const month = next.getMonth();
    const day = next.getDate();
    next.setDate(1);
    next.setFullYear(next.getFullYear() + 1);
    next.setMonth(month);
    next.setDate(Math.min(day, new Date(next.getFullYear(), month + 1, 0).getDate()));
  }
  return next;
};

export default function AddExpenseScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const paramGroupId = params.groupId as string;
  const paramExpenseId = params.expenseId as string;

  const [selectedGroupId, setSelectedGroupId] = useState<string>(paramGroupId || '');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [splitType, setSplitType] = useState<'EQUAL' | 'EXACT' | 'PERCENTAGE'>('EQUAL');
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState<Date>(new Date());
  const [repeatFrequency, setRepeatFrequency] = useState<'none' | 'weekly' | 'fortnightly' | 'monthly' | 'yearly'>('none');
  const [clientRequestId] = useState(() => makeClientRequestId());
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [category, setCategory] = useState<string>('other');
  const [receiptUrl, setReceiptUrl] = useState<string>('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);
  const createTemplate = useCreateExpenseTemplate(selectedGroupId);
  const deleteTemplate = useDeleteExpenseTemplate(selectedGroupId);

  const getDaysInMonth = (dateObj: Date) => {
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      days.push(new Date(year, month, d));
    }
    return days;
  };

  // Payer and Participant selection states
  const currentUser = useAuthStore((state) => state.user);
  const currentUserId = currentUser?.id || 'u1';
  const [payerId, setPayerId] = useState<string>(currentUserId);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);

  // Exact amount splits and percentage splits states
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [percentages, setPercentages] = useState<Record<string, string>>({});

  // Fetch groups to select from if no groupId param is passed
  const { data: groups, isLoading: groupsLoading } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => {
      try {
        const { data } = await api.get('/groups');
        await writeOfflineCache('groups', data.data);
        return data.data;
      } catch (error: any) {
        if (!error.response) {
          const cached = await readOfflineCache<any[]>('groups');
          if (cached) return cached;
        }
        throw error;
      }
    },
  });

  // Fetch details of the expense to edit if editing
  const { data: expenseToEdit, isLoading: editLoading } = useQuery({
    queryKey: ['expense-to-edit', paramExpenseId],
    queryFn: async () => {
      if (!paramExpenseId) return null;
      const { data } = await api.get(`/expenses/${paramExpenseId}`);
      return data.data;
    },
    enabled: !!paramExpenseId,
  });

  // Fetch full details of the selected group to get active members list
  const { data: groupDetails } = useQuery({
    queryKey: ['group-details', selectedGroupId],
    queryFn: async () => {
      if (!selectedGroupId) return null;
      try {
        const { data } = await api.get(`/groups/${selectedGroupId}`);
        await writeOfflineCache(`group-${selectedGroupId}`, data.data);
        return data.data;
      } catch (error: any) {
        if (!error.response) {
          const cached = await readOfflineCache<any>(`group-${selectedGroupId}`);
          if (cached) return cached;
        }
        throw error;
      }
    },
    enabled: !!selectedGroupId,
  });

  const selectedGroup = groups?.find((g: any) => g._id === selectedGroupId);
  const selectedCurrency = groupDetails?.baseCurrency || selectedGroup?.baseCurrency || 'INR';
  const isSingleMemberGroup = selectedGroup ? selectedGroup.memberCount <= 1 : false;

  const members = groupDetails?.members || [];

  // Collapsed UI states
  const [showPayerOptions, setShowPayerOptions] = useState(false);
  const [showSplitOptions, setShowSplitOptions] = useState(false);

  // Re-sync default payer and participants when the group changes or loads (only if NOT editing)
  useEffect(() => {
    if (members.length > 0 && !paramExpenseId) {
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
  }, [members, currentUserId, paramExpenseId, groupDetails?.defaultSplit]);

  const applyTemplate = (template: any) => {
    setDescription(template.description);
    setCategory(template.category || 'other');
    if (template.payerId) setPayerId(String(template.payerId));
    setSelectedParticipantIds(template.participants.map((participant: any) => String(participant.userId)));
    if (template.splitMethod === 'percentage') {
      setSplitType('PERCENTAGE');
      setPercentages(Object.fromEntries(template.participants.map((participant: any) => [String(participant.userId), String(participant.value || 0)])));
    } else {
      setSplitType('EQUAL');
      setPercentages({});
    }
  };

  const handleSaveTemplate = () => {
    if (!description.trim() || selectedParticipantIds.length === 0) {
      Alert.alert('Template needs details', 'Enter a description and select participants first.');
      return;
    }
    if (splitType === 'EXACT') {
      Alert.alert('Template not supported', 'Exact amounts change per expense. Use Equal or Percentage for a reusable template.');
      return;
    }
    createTemplate.mutate({
      name: description.trim(),
      description: description.trim(),
      category,
      currency: selectedCurrency,
      splitMethod: splitType === 'PERCENTAGE' ? 'percentage' : 'equal',
      payerId,
      participants: selectedParticipantIds.map((userId) => ({
        userId,
        ...(splitType === 'PERCENTAGE' ? { value: Number(percentages[userId] || 0) } : {}),
      })),
    }, {
      onSuccess: () => Alert.alert('Template saved', 'You can reuse it from the top of this form.'),
      onError: (error: any) => Alert.alert('Could not save template', error.response?.data?.error || error.message),
    });
  };

  // Re-sync default splitType based on User Profile Settings
  useEffect(() => {
    if (currentUser?.defaultSplitMethod && !paramExpenseId && !groupDetails?.defaultSplit) {
      const defaultMethod = currentUser.defaultSplitMethod.toUpperCase();
      if (defaultMethod === 'EQUAL' || defaultMethod === 'EXACT' || defaultMethod === 'PERCENTAGE') {
        setSplitType(defaultMethod as any);
      }
    }
  }, [currentUser, paramExpenseId, groupDetails?.defaultSplit]);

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
        setCalendarMonth(parsedDate);
      }
      
      const editPayer = expenseToEdit.payers?.[0]?.userId;
      if (editPayer) {
        setPayerId(editPayer._id || editPayer.id || editPayer);
      }
      
      if (expenseToEdit.participants) {
        const participantIds = expenseToEdit.participants.map(
          (p: any) => p.userId?._id || p.userId?.id || p.userId
        );
        setSelectedParticipantIds(participantIds);

        // Pre-populate exact amounts and percentages
        const amtMap: Record<string, string> = {};
        const pctMap: Record<string, string> = {};
        expenseToEdit.participants.forEach((p: any) => {
          const mId = p.userId?._id || p.userId?.id || p.userId;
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
      setDate(new Date());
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
      Alert.alert('Upload Failed', err.response?.data?.error || err.message || 'Failed to upload receipt');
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
        date: date.toISOString(),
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
        if (repeatFrequency !== 'none') {
          const nextRunAt = nextRepeatDate(new Date(Math.max(Date.now(), date.getTime())), repeatFrequency);
          await api.post('/expenses/recurring', {
            ...payload,
            allowDuplicate: undefined,
            frequency: repeatFrequency,
            nextRunAt: nextRunAt.toISOString(),
          });
        }
        Alert.alert('Success', 'Expense logged successfully!');
      }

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
      if (!error.response && !paramExpenseId && pendingPayload && repeatFrequency === 'none') {
        await enqueueExpense(pendingPayload);
        Alert.alert(
          'Saved offline',
          'This expense is queued securely on this device and will sync automatically when the connection returns.',
        );
        router.back();
        return;
      }
      if (!error.response && repeatFrequency !== 'none') {
        Alert.alert('Connection required', 'Recurring expenses need an internet connection when first scheduled.');
        return;
      }
      const errorMsg = error.response?.data?.error || error.message || 'Failed to save expense';
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  if (paramExpenseId && editLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={THEME.accent} />
        <Text style={styles.loadingText}>Fetching transaction details...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        {/* Select Group */}
        {!paramGroupId && !paramExpenseId && (
          <>
            <Text style={styles.label}>Select Group</Text>
            {groupsLoading ? (
              <ActivityIndicator color={THEME.accent} size="small" style={{ marginBottom: 16 }} />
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

        {!paramExpenseId && groupDetails?.expenseTemplates?.length > 0 && (
          <View style={styles.templateSection}>
            <Text style={styles.label}>Quick Templates</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateList}>
              {groupDetails.expenseTemplates.map((template: any) => (
                <TouchableOpacity
                  key={template._id}
                  style={styles.templateChip}
                  onPress={() => applyTemplate(template)}
                  onLongPress={() => Alert.alert(
                    'Delete template?',
                    template.name,
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteTemplate.mutate(template._id) },
                    ],
                  )}
                >
                  <Text style={styles.templateChipText}>{template.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text style={styles.templateHint}>Tap to apply • Hold to delete</Text>
          </View>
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
          placeholderTextColor={THEME.textMuted}
          value={description}
          onChangeText={setDescription}
        />

        <Text style={styles.label}>Total Cost ({currencySymbol(selectedCurrency)})</Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor={THEME.textMuted}
          keyboardType="decimal-pad"
          value={amountStr}
          onChangeText={setAmountStr}
        />

        <Text style={styles.label}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll} contentContainerStyle={styles.categoryScrollContainer}>
          {[
            { id: 'dining', label: 'Food 🍔' },
            { id: 'travel', label: 'Travel ✈️' },
            { id: 'groceries', label: 'Groceries 🛒' },
            { id: 'rent', label: 'Rent 🏠' },
            { id: 'entertainment', label: 'Entertainment 🍿' },
            { id: 'other', label: 'Other 📦' },
          ].map((cat) => {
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
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>Date</Text>
        <View style={styles.dateRow}>
          <TouchableOpacity style={styles.dateSelector} onPress={() => setShowCalendar(true)}>
            <Text style={styles.dateText}>
              {date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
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
              <ActivityIndicator color={THEME.accent} size="small" />
            ) : (
              <>
                <Text style={styles.receiptIcon}>{receiptUrl ? '🧾' : '📎'}</Text>
                {receiptUrl && <View style={styles.receiptDot} />}
              </>
            )}
          </TouchableOpacity>
        </View>

        {!paramExpenseId && (
          <>
            <Text style={styles.label}>Repeat</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.repeatRow}>
              {([
                ['none', 'Just once'],
                ['weekly', 'Weekly'],
                ['fortnightly', 'Every 2 weeks'],
                ['monthly', 'Monthly'],
                ['yearly', 'Yearly'],
              ] as const).map(([value, label]) => (
                <TouchableOpacity
                  key={value}
                  style={[styles.repeatChip, repeatFrequency === value && styles.repeatChipActive]}
                  onPress={() => setRepeatFrequency(value)}
                >
                  <Text style={[styles.repeatChipText, repeatFrequency === value && styles.repeatChipTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        <Modal
          visible={showCalendar}
          transparent
          animationType="fade"
          onRequestClose={() => setShowCalendar(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.calendarCard}>
              {/* Header row: Month & Year selection with Left/Right Nav arrows */}
              <View style={styles.calendarHeaderRow}>
                <TouchableOpacity onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}>
                  <Text style={styles.navArrow}>◀</Text>
                </TouchableOpacity>
                <Text style={styles.calendarMonthName}>
                  {calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </Text>
                <TouchableOpacity onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>
                  <Text style={styles.navArrow}>▶</Text>
                </TouchableOpacity>
              </View>

              {/* Days of Week Row */}
              <View style={styles.weekdaysRow}>
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((wd) => (
                  <Text key={wd} style={styles.weekdayLabel}>{wd}</Text>
                ))}
              </View>

              {/* Days Grid */}
              <View style={styles.daysGrid}>
                {getDaysInMonth(calendarMonth).map((day, idx) => {
                  if (!day) return <View key={`empty-${idx}`} style={styles.dayBoxEmpty} />;
                  const isSelected = day.toDateString() === date.toDateString();
                  const isToday = day.toDateString() === new Date().toDateString();

                  return (
                    <TouchableOpacity
                      key={day.toISOString()}
                      style={[
                        styles.dayBox,
                        isSelected && styles.dayBoxSelected,
                        isToday && !isSelected && styles.dayBoxToday,
                      ]}
                      onPress={() => {
                        setDate(day);
                        setShowCalendar(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          isSelected && styles.dayTextSelected,
                          isToday && !isSelected && styles.dayTextToday,
                        ]}
                      >
                        {day.getDate()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Footer close button */}
              <TouchableOpacity style={styles.closeBtn} onPress={() => setShowCalendar(false)}>
                <Text style={styles.closeBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showReceiptPreview}
          transparent
          animationType="fade"
          onRequestClose={() => setShowReceiptPreview(false)}
        >
          <View style={styles.receiptModalOverlay}>
            <View style={styles.receiptModalCard}>
              <Image source={authenticatedImageSource(receiptUrl)} style={styles.receiptModalImage} resizeMode="contain" />
              <View style={styles.receiptModalActions}>
                <TouchableOpacity style={styles.receiptModalButton} onPress={() => setShowReceiptPreview(false)}>
                  <Text style={styles.receiptModalButtonText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.receiptModalButton, styles.receiptRemoveButton]}
                  onPress={() => {
                    setReceiptUrl('');
                    setShowReceiptPreview(false);
                  }}
                >
                  <Text style={styles.receiptRemoveText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Paid By */}
        {!isSingleMemberGroup && members.length > 1 && (
          <View style={styles.pickerSection}>
            {showPayerOptions ? (
              <>
                <View style={styles.pickerHeaderRow}>
                  <Text style={styles.label}>Paid By</Text>
                  <TouchableOpacity onPress={() => setShowPayerOptions(false)}>
                    <Text style={styles.collapseTextLink}>Done</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memberPickerScroll}>
                  {members.map((m: any) => {
                    const isSelected = payerId === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.memberSelectItem,
                          isSelected && styles.memberSelectItemActive,
                        ]}
                        onPress={() => {
                          setPayerId(m.id);
                          setShowPayerOptions(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.memberSelectText,
                            isSelected && styles.memberSelectTextActive,
                          ]}
                        >
                          {m.id === currentUserId ? 'You' : m.name || 'Member'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            ) : (
              <TouchableOpacity style={styles.collapsedSelector} onPress={() => setShowPayerOptions(true)}>
                <Text style={styles.collapsedLabel}>Paid By</Text>
                <Text style={styles.collapsedValue}>
                  {payerId === currentUserId ? 'You' : (members.find((m: any) => m.id === payerId)?.name || 'Member')} ▾
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Split Method section */}
        {!isSingleMemberGroup && (
          <View style={styles.pickerSection}>
            {showSplitOptions ? (
              <>
                <View style={styles.pickerHeaderRow}>
                  <Text style={styles.label}>Split Method</Text>
                  <TouchableOpacity onPress={() => setShowSplitOptions(false)}>
                    <Text style={styles.collapseTextLink}>Done</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.splitRow}>
                  {['EQUAL', 'EXACT', 'PERCENTAGE'].map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.splitBtn,
                        splitType === type && styles.splitBtnActive,
                      ]}
                      onPress={() => setSplitType(type as any)}
                    >
                      <Text
                        style={[
                          styles.splitText,
                          splitType === type && styles.splitTextActive,
                        ]}
                      >
                        {type}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* EQUAL split */}
                {splitType === 'EQUAL' && members.length > 1 && (
                  <View style={styles.methodSection}>
                    <Text style={styles.methodTitle}>Split Equally Among</Text>
                    <View style={styles.participantsContainer}>
                      {members.map((m: any) => {
                        const isSelected = selectedParticipantIds.includes(m.id);
                        const perPersonShare = isSelected && selectedParticipantIds.length > 0 
                          ? Math.round((parseFloat(amountStr || '0') * 100) / selectedParticipantIds.length) / 100
                          : 0;

                        return (
                          <TouchableOpacity
                            key={m.id}
                            style={[
                              styles.participantCheckboxItem,
                              isSelected && styles.participantCheckboxItemActive,
                            ]}
                            onPress={() => {
                              if (isSelected) {
                                if (selectedParticipantIds.length > 1) {
                                  setSelectedParticipantIds(selectedParticipantIds.filter((id) => id !== m.id));
                                }
                              } else {
                                setSelectedParticipantIds([...selectedParticipantIds, m.id]);
                              }
                            }}
                          >
                            <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                              {isSelected && <Text style={styles.checkboxCheck}>✓</Text>}
                            </View>
                            <Text style={styles.participantName}>
                              {m.id === currentUserId ? 'You' : m.name || 'Member'}
                            </Text>
                            {isSelected && perPersonShare > 0 && (
                              <Text style={styles.perPersonCost}>
                                {currencySymbol(selectedCurrency)}{perPersonShare.toFixed(2)}
                              </Text>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                {/* EXACT split */}
                {splitType === 'EXACT' && members.length > 1 && (
                  <View style={styles.methodSection}>
                    <Text style={styles.methodTitle}>Split by Exact Amounts</Text>
                    <View style={styles.methodSubSection}>
                      {members.map((m: any) => (
                        <View key={m.id} style={styles.memberAmountRow}>
                          <Text style={styles.memberLabel}>
                            {m.id === currentUserId ? 'You' : m.name || 'Member'}
                          </Text>
                          <View style={styles.memberInputContainer}>
                            <Text style={styles.currencySymbol}>{currencySymbol(selectedCurrency)}</Text>
                            <TextInput
                              style={styles.memberTextInput}
                              placeholder="0.00"
                              placeholderTextColor={THEME.textMuted}
                              keyboardType="decimal-pad"
                              value={exactAmounts[m.id] || ''}
                              onChangeText={(text) => setExactAmounts({ ...exactAmounts, [m.id]: text })}
                            />
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* PERCENTAGE split */}
                {splitType === 'PERCENTAGE' && members.length > 1 && (
                  <View style={styles.methodSection}>
                    <Text style={styles.methodTitle}>Split by Percentages</Text>
                    <View style={styles.methodSubSection}>
                      {members.map((m: any) => (
                        <View key={m.id} style={styles.memberAmountRow}>
                          <Text style={styles.memberLabel}>
                            {m.id === currentUserId ? 'You' : m.name || 'Member'}
                          </Text>
                          <View style={styles.memberInputContainer}>
                            <TextInput
                              style={[styles.memberTextInput, { textAlign: 'right', marginRight: 4 }]}
                              placeholder="0"
                              placeholderTextColor={THEME.textMuted}
                              keyboardType="numeric"
                              value={percentages[m.id] || ''}
                              onChangeText={(text) => setPercentages({ ...percentages, [m.id]: text })}
                            />
                            <Text style={styles.percentageSymbol}>%</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </>
            ) : (
              <TouchableOpacity style={styles.collapsedSelector} onPress={() => setShowSplitOptions(true)}>
                <Text style={styles.collapsedLabel}>Split Method</Text>
                <Text style={styles.collapsedValue}>
                  {splitType === 'EQUAL' ? 'Equally' : splitType === 'EXACT' ? 'Exact Amounts' : 'Percentages'} ▾
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {!paramExpenseId && (
          <TouchableOpacity
            style={styles.saveTemplateButton}
            onPress={handleSaveTemplate}
            disabled={createTemplate.isPending || groupDetails?.isClosed || groupDetails?.currentUserRole === 'viewer'}
          >
            {createTemplate.isPending
              ? <ActivityIndicator color={THEME.primary} size="small" />
              : <Text style={styles.saveTemplateText}>Save current setup as template</Text>}
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.submitButton}
          onPress={() => handleSave()}
          disabled={loading || !selectedGroupId || groupDetails?.isClosed || groupDetails?.currentUserRole === 'viewer'}
        >
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.submitButtonText}>Save Expense</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  content: {
    padding: 16,
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: THEME.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  loadingText: {
    color: THEME.textMuted,
    marginTop: 12,
    fontSize: 16,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: THEME.text,
    marginBottom: 20,
    textAlign: 'center',
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
  },
  label: {
    fontSize: 12,
    color: THEME.textMuted,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  groupPickerScroll: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  groupSelectItem: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.background,
    marginRight: 8,
  },
  groupSelectItemActive: {
    borderColor: THEME.accent,
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
  },
  groupSelectText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: 'bold',
  },
  groupSelectTextActive: {
    color: THEME.accent,
  },
  noGroupText: {
    color: THEME.warning,
    fontSize: 13,
    marginBottom: 16,
  },
  input: {
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
  },
  memberPickerScroll: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  memberSelectItem: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.background,
    marginRight: 8,
  },
  memberSelectItemActive: {
    borderColor: THEME.accent,
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
  },
  memberSelectText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: 'bold',
  },
  memberSelectTextActive: {
    color: THEME.accent,
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  splitBtn: {
    flex: 1,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 6,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  splitBtnActive: {
    borderColor: THEME.primary,
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  splitText: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: 'bold',
  },
  splitTextActive: {
    color: THEME.primary,
  },
  methodSection: {
    backgroundColor: THEME.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 12,
    marginBottom: 16,
  },
  methodTitle: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  participantsContainer: {
    marginBottom: 4,
  },
  participantCheckboxItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.card,
    marginBottom: 6,
  },
  participantCheckboxItemActive: {
    borderColor: THEME.primary,
    backgroundColor: 'rgba(99, 102, 241, 0.05)',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkboxActive: {
    borderColor: THEME.primary,
    backgroundColor: THEME.primary,
  },
  checkboxCheck: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  participantName: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  perPersonCost: {
    color: THEME.accent,
    fontSize: 13,
    fontWeight: 'bold',
  },
  methodSubSection: {
    marginTop: 4,
  },
  memberAmountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: THEME.border,
  },
  memberLabel: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  memberInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    width: 120,
    height: 36,
  },
  currencySymbol: {
    color: THEME.textMuted,
    fontSize: 14,
    marginRight: 4,
  },
  percentageSymbol: {
    color: THEME.textMuted,
    fontSize: 14,
  },
  memberTextInput: {
    flex: 1,
    color: THEME.text,
    fontSize: 14,
    padding: 0,
  },
  submitButton: {
    backgroundColor: THEME.primary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  pickerSection: {
    marginBottom: 16,
  },
  pickerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  collapseTextLink: {
    color: THEME.primary,
    fontWeight: 'bold',
    fontSize: 12,
  },
  collapsedSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  collapsedLabel: {
    color: THEME.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  collapsedValue: {
    color: THEME.accent,
    fontSize: 14,
    fontWeight: 'bold',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: 16,
  },
  templateSection: { marginBottom: 14 },
  templateList: { gap: 8, paddingRight: 8 },
  templateChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(99,102,241,0.4)', backgroundColor: 'rgba(99,102,241,0.1)' },
  templateChipText: { color: THEME.primary, fontSize: 12, fontWeight: '800' },
  templateHint: { color: THEME.textMuted, fontSize: 10, marginTop: 5 },
  readOnlyBanner: { padding: 12, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(245,158,11,0.45)', backgroundColor: 'rgba(245,158,11,0.1)', marginBottom: 14 },
  readOnlyTitle: { color: THEME.warning, fontSize: 13, fontWeight: '900' },
  readOnlyText: { color: THEME.textMuted, fontSize: 11, lineHeight: 16, marginTop: 3 },
  saveTemplateButton: { minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: 'rgba(99,102,241,0.4)', marginBottom: 10 },
  saveTemplateText: { color: THEME.primary, fontSize: 12, fontWeight: '800' },
  repeatRow: { gap: 7, paddingBottom: 14 },
  repeatChip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: THEME.border },
  repeatChipActive: { borderColor: THEME.primary, backgroundColor: 'rgba(99,102,241,0.13)' },
  repeatChipText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  repeatChipTextActive: { color: THEME.primary },
  dateSelector: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 0,
  },
  dateText: {
    color: THEME.text,
    fontSize: 16,
  },
  calendarIcon: {
    fontSize: 18,
    color: THEME.textMuted,
  },
  receiptIconButton: {
    width: 46,
    marginLeft: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptIconButtonAttached: {
    borderColor: THEME.accent,
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
  },
  receiptIcon: {
    fontSize: 19,
  },
  receiptDot: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: THEME.success,
    borderWidth: 1,
    borderColor: THEME.background,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  calendarCard: {
    backgroundColor: THEME.card,
    width: 320,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 12,
  },
  navArrow: {
    color: THEME.accent,
    fontSize: 18,
    padding: 8,
    fontWeight: 'bold',
  },
  calendarMonthName: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  weekdaysRow: {
    flexDirection: 'row',
    width: 280,
    justifyContent: 'flex-start',
    marginBottom: 8,
  },
  weekdayLabel: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '600',
    width: 40,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 280,
    justifyContent: 'flex-start',
  },
  dayBox: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  dayBoxSelected: {
    backgroundColor: THEME.primary,
  },
  dayBoxToday: {
    borderWidth: 1,
    borderColor: THEME.accent,
  },
  dayBoxEmpty: {
    width: 40,
    height: 40,
  },
  dayText: {
    color: THEME.text,
    fontSize: 13,
    textAlign: 'center',
  },
  dayTextSelected: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  dayTextToday: {
    color: THEME.accent,
    fontWeight: 'bold',
  },
  closeBtn: {
    alignSelf: 'center',
    marginTop: 12,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  closeBtnText: {
    color: THEME.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  receiptModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
  },
  receiptModalCard: {
    height: '78%',
    backgroundColor: THEME.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 10,
  },
  receiptModalImage: {
    flex: 1,
    width: '100%',
    borderRadius: 8,
    backgroundColor: THEME.background,
  },
  receiptModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  receiptModalButton: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 7,
    backgroundColor: THEME.primary,
  },
  receiptModalButtonText: {
    color: THEME.white,
    fontSize: 13,
    fontWeight: '700',
  },
  receiptRemoveButton: {
    marginLeft: 8,
    borderWidth: 1,
    borderColor: THEME.danger,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
  },
  receiptRemoveText: {
    color: THEME.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  categoryScroll: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  categoryScrollContainer: {
    paddingRight: 16,
  },
  categoryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.card,
    marginRight: 8,
  },
  categoryBtnActive: {
    borderColor: THEME.accent,
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
  },
  categoryBtnText: {
    color: THEME.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  categoryBtnTextActive: {
    color: THEME.accent,
  },
  receiptContainer: {
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  receiptSpinnerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  receiptSpinnerText: {
    color: THEME.textMuted,
    fontSize: 13,
    marginLeft: 10,
  },
  receiptPreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  receiptPreviewImage: {
    width: 60,
    height: 60,
    borderRadius: 6,
    marginRight: 12,
    backgroundColor: THEME.card,
  },
  receiptPreviewDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  receiptSuccessText: {
    color: THEME.success,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  removeReceiptBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    alignSelf: 'flex-start',
  },
  removeReceiptBtnText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
  },
  uploadReceiptBtn: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
    borderColor: 'rgba(20, 184, 166, 0.4)',
    borderWidth: 1,
    borderRadius: 8,
    borderStyle: 'dashed',
  },
  uploadReceiptBtnText: {
    color: THEME.accent,
    fontSize: 13,
    fontWeight: 'bold',
  },
});
