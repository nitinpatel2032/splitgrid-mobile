import { StyleSheet } from 'react-native';
import { surfaceShadow, type Theme } from '../../../ui/theme';

export const createStyles = (theme: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { flexGrow: 1, padding: 16, paddingBottom: 32 },
  card: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 18, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card, ...surfaceShadow(theme) },
  typeBanner: { padding: 14, marginBottom: 18, borderRadius: 13, backgroundColor: theme.primarySoft },
  typeTitle: { color: theme.text, fontSize: 17, fontWeight: '900' },
  typeText: { color: theme.textMuted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  label: { color: theme.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  input: { minHeight: 48, paddingHorizontal: 13, marginBottom: 15, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.background, color: theme.text, fontSize: 15 },
  textArea: { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' },
  peopleRow: { gap: 8, paddingBottom: 10 },
  personChip: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.background },
  personChipActive: { borderColor: theme.primaryBorder, backgroundColor: theme.primarySoft },
  personChipText: { color: theme.textMuted, fontSize: 11, fontWeight: '800' },
  personChipTextActive: { color: theme.primary },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
  category: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.background },
  categoryActive: { borderColor: theme.primaryBorder, backgroundColor: theme.primarySoft },
  categoryText: { color: theme.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'capitalize' },
  categoryTextActive: { color: theme.primary },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4, borderRadius: 11, backgroundColor: theme.primary },
  expenseButton: { backgroundColor: theme.warning },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: theme.white, fontSize: 14, fontWeight: '900' },
});
