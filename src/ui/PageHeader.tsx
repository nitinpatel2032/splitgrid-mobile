import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UI, useAppTheme, type Theme } from './theme';

export function PageHeader({ title, subtitle, right, style }: { title: string; subtitle?: string; right?: React.ReactNode; style?: ViewStyle }) {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10, paddingHorizontal: width >= 768 ? 24 : UI.pagePadding }, style]}>
      <View style={styles.accentRail} />
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const createStyles = (THEME: Theme) => StyleSheet.create({
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  accentRail: {
    width: 3,
    height: 34,
    borderRadius: 3,
    marginRight: 12,
    backgroundColor: THEME.accent,
  },
  copy: { flex: 1, minWidth: 0, flexShrink: 1, paddingRight: 10 },
  title: { color: THEME.text, fontSize: 23, lineHeight: 29, fontWeight: '800', letterSpacing: -0.35 },
  subtitle: { color: THEME.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 },
});
