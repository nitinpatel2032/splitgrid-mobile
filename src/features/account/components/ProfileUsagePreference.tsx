import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import type { UserProfile } from '../../../store/authStore';
import { createStyles } from '../screens/profile.styles';
import { useThemedStyles } from '../../../ui/theme';

export type UsageMode = NonNullable<UserProfile['usageMode']>;
const MODES: Array<{ value: UsageMode; title: string; description: string }> = [
  { value: 'group_expenses', title: 'Group expenses', description: 'Groups, shared expenses, balances and settlements first.' },
  { value: 'personal_spending', title: 'Personal spending', description: 'Spending, categories, budgets and analysis first.' },
  { value: 'contractor', title: 'Project work', description: 'Clients, projects, received amounts and member ledgers first.' },
  { value: 'quick_split', title: 'Quick bill splitting', description: 'Open Quick Split first for temporary, no-account participants.' },
  { value: 'everything', title: 'Everything', description: 'Keep the complete general-purpose SplitGrid layout.' },
];

export function ProfileUsagePreference({ user, isUpdating, onSelect }: { user: UserProfile | null; isUpdating: boolean; onSelect: (mode: UsageMode) => void }) {
  const styles = useThemedStyles(createStyles);
  const selected = user?.usageMode || 'everything';
  return <View style={styles.section}>
    <Text style={styles.sectionTitle}>Primary use</Text>
    <Text style={styles.fieldValue}>Choose what SplitGrid should place first. No feature will be removed.</Text>
    <View style={styles.usageModeList}>{MODES.map((mode) => <TouchableOpacity key={mode.value} disabled={isUpdating} style={[styles.usageModeCard, selected === mode.value && styles.currencyChipActive]} onPress={() => onSelect(mode.value)}>
      <Text style={[styles.usageModeTitle, selected === mode.value && styles.currencyChipTextActive]}>{mode.title}</Text>
      <Text style={[styles.usageModeDescription, selected === mode.value && styles.currencyChipTextActive]}>{mode.description}</Text>
    </TouchableOpacity>)}</View>
  </View>;
}
