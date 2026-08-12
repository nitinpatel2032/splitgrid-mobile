import { StyleSheet } from 'react-native';
import { surfaceShadow, type Theme } from '../../../ui/theme';

export const createStyles = (theme: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { flexGrow: 1, padding: 16, paddingBottom: 32 },
  card: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 18, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card, ...surfaceShadow(theme) },
  intro: { color: theme.textMuted, fontSize: 13, lineHeight: 19, marginBottom: 20 },
  label: { color: theme.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  input: { minHeight: 48, paddingHorizontal: 13, marginBottom: 15, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.background, color: theme.text, fontSize: 15 },
  textArea: { minHeight: 92, paddingTop: 12, textAlignVertical: 'top' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
  choice: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.background },
  choiceActive: { borderColor: theme.primaryBorder, backgroundColor: theme.primarySoft },
  choiceText: { color: theme.textMuted, fontSize: 12, fontWeight: '800' },
  choiceTextActive: { color: theme.primary },
  helper: { color: theme.textMuted, fontSize: 10, marginTop: -10, marginBottom: 15 },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 5, borderRadius: 11, backgroundColor: theme.primary },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: theme.white, fontSize: 14, fontWeight: '900' },
});
