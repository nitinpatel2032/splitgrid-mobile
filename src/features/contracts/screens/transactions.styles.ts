import { StyleSheet } from 'react-native';
import { surfaceShadow, type Theme } from '../../../ui/theme';

export const createStyles = (theme: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  filters: { flexDirection: 'row', gap: 8, padding: 14, borderBottomWidth: 1, borderBottomColor: theme.border, backgroundColor: theme.card },
  filter: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 19, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.background },
  filterActive: { borderColor: theme.primary, backgroundColor: theme.primary },
  filterText: { color: theme.textMuted, fontSize: 11, fontWeight: '800' },
  filterTextActive: { color: theme.white },
  list: { width: '100%', maxWidth: 820, alignSelf: 'center', padding: 14, paddingBottom: 30 },
  card: { flexDirection: 'row', alignItems: 'flex-start', padding: 14, marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card, ...surfaceShadow(theme) },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 11, borderRadius: 12, backgroundColor: theme.primarySoft },
  copy: { flex: 1, minWidth: 0 },
  purpose: { color: theme.text, fontSize: 13, fontWeight: '900' },
  meta: { color: theme.textMuted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  notes: { color: theme.textMuted, fontSize: 11, lineHeight: 16, marginTop: 6 },
  amount: { marginLeft: 10, fontSize: 13, fontWeight: '900' },
  received: { color: theme.success },
  expense: { color: theme.warning },
  delete: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center', marginTop: 7, paddingHorizontal: 8 },
  deleteText: { color: theme.danger, fontSize: 10, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  emptyTitle: { color: theme.text, fontSize: 17, fontWeight: '900' },
  emptyText: { color: theme.textMuted, fontSize: 12, marginTop: 5, textAlign: 'center' },
});
