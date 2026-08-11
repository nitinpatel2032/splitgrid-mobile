import React from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { UI, useAppTheme, type Theme } from './theme';
import { useAuthStore } from '../store/authStore';

export function PageHeader({ title, subtitle, right, style, showAccountActions = true }: { title: string; subtitle?: string; right?: React.ReactNode; style?: ViewStyle; showAccountActions?: boolean }) {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const { width } = useWindowDimensions();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10, paddingHorizontal: width >= 768 ? 24 : UI.pagePadding }, style]}>
      <View style={styles.accentRail} />
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <View style={styles.actions}>
        {right}
        {showAccountActions ? <>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Search" style={styles.iconButton} onPress={() => router.push('/search')}>
            <Ionicons name="search" size={18} color={theme.accent} />
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open profile" style={styles.profileButton} onPress={() => router.push('/profile')}>
            <Text style={styles.profileText}>{user?.name?.substring(0, 1).toUpperCase() || 'N'}</Text>
          </TouchableOpacity>
        </> : null}
      </View>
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
  copy: { flex: 1, minWidth: 0, flexShrink: 1, paddingRight: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 0 },
  iconButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.background },
  profileButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.primary },
  profileText: { color: THEME.white, fontSize: 13, fontWeight: '900' },
  title: { color: THEME.text, fontSize: 23, lineHeight: 29, fontWeight: '800', letterSpacing: -0.35 },
  subtitle: { color: THEME.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 },
});
