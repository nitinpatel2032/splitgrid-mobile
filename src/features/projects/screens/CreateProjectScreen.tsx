import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SUPPORTED_CURRENCIES, currencyLabel, type SupportedCurrency } from '../../../utils/currency';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useCreateProject } from '../hooks/useProjects';
import { createStyles } from './create.styles';


export default function CreateProjectScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const createProject = useCreateProject();
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState<SupportedCurrency>('INR');
  const [description, setDescription] = useState('');
  const budgetValue = parseFloat(budget);
  const budgetValid = !budget.trim() || (Number.isFinite(budgetValue) && budgetValue >= 0);
  const canSubmit = name.trim().length > 0 && budgetValid && !createProject.isPending;

  const submit = () => {
    if (!canSubmit) return;
    createProject.mutate({
      name: name.trim(),
      budgetAmount: budget.trim() ? Math.round(budgetValue * 100) : undefined,
      currency,
      description: description.trim() || undefined,
    }, {
      onSuccess: () => router.back(),
      onError: (error) => Alert.alert('Could not create project', getApiErrorMessage(error, 'Please try again.')),
    });
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.intro}>Give the project a name. Add a budget only if you want budget tracking; received and spending records work without it.</Text>
          <Text style={styles.label}>Project name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Office renovation" placeholderTextColor={theme.textMuted} maxLength={120} />
          <Text style={styles.label}>Budget (optional)</Text>
          <TextInput style={styles.input} value={budget} onChangeText={(value) => setBudget(value.replace(/[^0-9.]/g, ''))} placeholder="0.00" placeholderTextColor={theme.textMuted} keyboardType="decimal-pad" />
          <Text style={styles.label}>Currency</Text>
          <View style={styles.row}>{SUPPORTED_CURRENCIES.map((item) => <TouchableOpacity key={item} style={[styles.choice, item === currency && styles.choiceActive]} onPress={() => setCurrency(item)}><Text style={[styles.choiceText, item === currency && styles.choiceTextActive]}>{currencyLabel(item)}</Text></TouchableOpacity>)}</View>
          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="Scope and important notes" placeholderTextColor={theme.textMuted} multiline maxLength={1000} />
          <Text style={styles.helper}>{description.length}/1000</Text>
          <TouchableOpacity accessibilityRole="button" style={[styles.button, !canSubmit && styles.buttonDisabled]} disabled={!canSubmit} onPress={submit}>{createProject.isPending ? <ActivityIndicator color={theme.white} /> : <Text style={styles.buttonText}>Create project</Text>}</TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
