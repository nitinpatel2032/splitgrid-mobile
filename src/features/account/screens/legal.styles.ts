import { StyleSheet } from 'react-native';
import { type Theme } from '../../../ui/theme';

export const createStyles = (theme: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 20, paddingBottom: 48 },
  updated: { color: theme.textMuted, fontSize: 12, marginBottom: 18 },
  intro: { color: theme.text, fontSize: 14, lineHeight: 22, marginBottom: 20 },
  section: { marginBottom: 20, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card },
  title: { color: theme.text, fontSize: 17, fontWeight: '900', marginBottom: 8 },
  body: { color: theme.textMuted, fontSize: 13, lineHeight: 21 },
  link: { color: theme.primary, fontWeight: '800' },
});