import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { useAppTheme, type Theme } from './theme';

export function QuickAddMenu() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const mode = useAuthStore((state) => state.user?.usageMode || 'everything');
  const [open, setOpen] = useState(false);
  const go = (path: any) => { setOpen(false); router.push(path); };
  const actions = [
    { title: 'Expense', hint: 'Add a shared group expense', icon: 'receipt-outline', path: '/(expense)/add', visible: mode !== 'contractor' && mode !== 'quick_split' },
    { title: 'Settlement', hint: 'Record money paid between members', icon: 'swap-horizontal-outline', path: '/(settlement)/add', visible: mode === 'group_expenses' || mode === 'everything' },
    { title: 'Group', hint: 'Create a shared or temporary group', icon: 'people-outline', path: '/(group)/create', visible: mode === 'group_expenses' || mode === 'everything' },
    { title: 'Contract', hint: 'Create a client contract', icon: 'briefcase-outline', path: '/(contract)/create', visible: mode === 'contractor' || mode === 'everything' },
    { title: 'Quick Split', hint: 'Split a bill without accounts', icon: 'calculator-outline', path: '/bill-splitter', visible: mode === 'quick_split' || mode === 'everything' },
  ].filter((action) => action.visible);

  return <>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open quick add menu" style={styles.fab} onPress={() => setOpen(true)}>
      <Ionicons name="add" size={30} color="#FFFFFF" />
    </TouchableOpacity>
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
      <TouchableOpacity activeOpacity={1} style={styles.backdrop} onPress={() => setOpen(false)}>
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <View style={styles.handle} />
          <Text style={styles.title}>What would you like to add?</Text>
          {actions.map((action) => <TouchableOpacity key={action.title} style={styles.action} onPress={() => go(action.path)}>
            <View style={styles.icon}><Ionicons name={action.icon as any} size={20} color={theme.primary} /></View>
            <View style={{ flex: 1 }}><Text style={styles.actionTitle}>{action.title}</Text><Text style={styles.hint}>{action.hint}</Text></View>
            <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
          </TouchableOpacity>)}
          <TouchableOpacity style={styles.cancel} onPress={() => setOpen(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  </>;
}

const createStyles = (t: Theme) => StyleSheet.create({
  fab: { position: 'absolute', right: 20, bottom: 20, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: t.primary, elevation: 7, shadowColor: '#000', shadowOpacity: .24, shadowRadius: 7, shadowOffset: { width: 0, height: 4 } },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.62)' },
  sheet: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 18, paddingTop: 9, paddingBottom: 24, borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: t.card, borderWidth: 1, borderColor: t.border },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14, backgroundColor: t.border },
  title: { color: t.text, fontSize: 19, fontWeight: '900', marginBottom: 10 },
  action: { minHeight: 62, flexDirection: 'row', alignItems: 'center', padding: 10, marginTop: 7, borderRadius: 13, borderWidth: 1, borderColor: t.border, backgroundColor: t.background },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: t.primarySoft },
  actionTitle: { color: t.text, fontSize: 14, fontWeight: '800' },
  hint: { color: t.textMuted, fontSize: 10, marginTop: 3 },
  cancel: { minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  cancelText: { color: t.textMuted, fontSize: 13, fontWeight: '800' },
});