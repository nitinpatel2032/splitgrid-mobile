import React from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { UI, useAppTheme, type Theme } from './theme';

type Props = { title: string; subtitle?: string; right?: React.ReactNode; onBack?: () => void };

export function ScreenHeader({ title, subtitle, right, onBack }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { theme } = useAppTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8, paddingHorizontal: width >= 768 ? 24 : UI.pagePadding }]}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" style={styles.back} onPress={onBack ?? router.back}>
        <Ionicons name="chevron-back" size={24} color={theme.text} />
      </TouchableOpacity>
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const createStyles = (theme: Theme) => StyleSheet.create({
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingBottom: 12, backgroundColor: theme.card, borderBottomWidth: 1, borderBottomColor: theme.border },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  copy: { flex: 1, minWidth: 0 },
  title: { color: theme.text, fontSize: 19, lineHeight: 24, fontWeight: '900' },
  subtitle: { color: theme.textMuted, fontSize: 11, lineHeight: 16, marginTop: 1 },
  right: { marginLeft: 10 },
});
