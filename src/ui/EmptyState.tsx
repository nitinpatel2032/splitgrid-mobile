import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, type Theme } from './theme';

type Props = { icon?: React.ComponentProps<typeof Ionicons>['name']; title: string; message: string; actionLabel?: string; onAction?: () => void };

export function EmptyState({ icon = 'file-tray-outline', title, message, actionLabel, onAction }: Props) {
  const { theme } = useAppTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  return <View style={styles.container}><View style={styles.icon}><Ionicons name={icon} size={25} color={theme.primary} /></View><Text style={styles.title}>{title}</Text><Text style={styles.message}>{message}</Text>{actionLabel && onAction ? <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={onAction}><Text style={styles.actionText}>{actionLabel}</Text></TouchableOpacity> : null}</View>;
}

const createStyles = (theme: Theme) => StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 36 },
  icon: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: theme.primarySoft },
  title: { color: theme.text, fontSize: 16, fontWeight: '900', marginTop: 13, textAlign: 'center' },
  message: { color: theme.textMuted, fontSize: 12, lineHeight: 18, marginTop: 5, textAlign: 'center' },
  action: { minHeight: 42, alignItems: 'center', justifyContent: 'center', marginTop: 16, paddingHorizontal: 17, borderRadius: 10, backgroundColor: theme.primary },
  actionText: { color: theme.white, fontSize: 12, fontWeight: '900' },
});
