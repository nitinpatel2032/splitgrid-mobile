import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { THEME, UI } from './theme';

export function PageHeader({ title, subtitle, right, style }: { title: string; subtitle?: string; right?: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.header, style]}>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: UI.pagePadding,
    paddingTop: UI.pageTop,
    paddingBottom: 16,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  copy: { flex: 1 },
  title: { color: THEME.text, fontSize: 22, lineHeight: 28, fontWeight: '800' },
  subtitle: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
});
