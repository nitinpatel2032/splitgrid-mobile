import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { createStyles } from '../screens/profile.styles';
import { useThemedStyles } from '../../../ui/theme';

export function ProfileAccordion({ title, subtitle, children, defaultOpen = false }: { title: string; subtitle: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const styles = useThemedStyles(createStyles); const [open, setOpen] = useState(defaultOpen);
  return <View style={styles.accordionCard}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.accordionHeader} onPress={() => setOpen((value) => !value)}>
      <View style={{ flex: 1 }}><Text style={styles.accordionTitle}>{title}</Text><Text style={styles.accordionSubtitle}>{subtitle}</Text></View><Text style={styles.accordionArrow}>{open ? '\u2212' : '+'}</Text>
    </TouchableOpacity>
    {open ? <View style={styles.accordionContent}>{children}</View> : null}
  </View>;
}