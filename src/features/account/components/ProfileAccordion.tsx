import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createStyles } from '../screens/profile.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

type AccordionIcon = React.ComponentProps<typeof Ionicons>['name'];

export function ProfileAccordion({ title, subtitle, icon, children, defaultOpen = false, open: controlledOpen, onToggle }: { title: string; subtitle: string; icon: AccordionIcon; children: React.ReactNode; defaultOpen?: boolean; open?: boolean; onToggle?: () => void }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles); const [localOpen, setLocalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? localOpen;
  const toggle = onToggle ?? (() => setLocalOpen((value) => !value));
  return <View style={styles.accordionCard}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.accordionHeader} onPress={toggle}>
      <View style={[styles.accordionIcon, open && styles.accordionIconOpen]}><Ionicons name={icon} size={20} color={open ? theme.white : theme.primary} /></View>
      <View style={styles.accordionCopy}><Text style={styles.accordionTitle}>{title}</Text><Text style={styles.accordionSubtitle}>{subtitle}</Text></View>
      <View style={styles.accordionAction}><Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={19} color={theme.primary} /></View>
    </TouchableOpacity>
    {open ? <View style={styles.accordionContent}>{children}</View> : null}
  </View>;
}
