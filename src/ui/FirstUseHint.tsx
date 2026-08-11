import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { hasSeenGuide, markGuideSeen } from '../services/usabilityPreferences';
import { useAppTheme, type Theme } from './theme';

export function FirstUseHint({ id, title, text }: { id: string; title: string; text: string }) {
  const { theme } = useAppTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const [visible, setVisible] = useState(false);
  useEffect(() => { void hasSeenGuide(id).then((seen) => setVisible(!seen)); }, [id]);
  if (!visible) return null;
  const dismiss = () => { setVisible(false); void markGuideSeen(id); };
  return <View style={styles.card}>
    <View style={{ flex: 1 }}><Text style={styles.title}>{title}</Text><Text style={styles.text}>{text}</Text></View>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Dismiss tip" style={styles.close} onPress={dismiss}><Text style={styles.closeText}>Got it</Text></TouchableOpacity>
  </View>;
}

const createStyles = (t: Theme) => StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 12, borderRadius: 12, borderWidth: 1, borderColor: t.primaryBorder, backgroundColor: t.primarySoft },
  title: { color: t.text, fontSize: 12, fontWeight: '900' },
  text: { color: t.textMuted, fontSize: 10, lineHeight: 15, marginTop: 3, paddingRight: 8 },
  close: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 9 },
  closeText: { color: t.primary, fontSize: 10, fontWeight: '900' },
});