import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getCalendarDays } from '../features/expenses/utils/calendar';
import { useAppTheme, type Theme } from './theme';
import { formatDate } from '../utils/dateTime';

type Props = { visible: boolean; value: Date; month: Date; onChangeMonth: (month: Date) => void; onSelect: (date: Date) => void; onClose: () => void };

export function CalendarDatePicker({ visible, value, month, onChangeMonth, onSelect, onClose }: Props) {
  const { theme } = useAppTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  return <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <View style={styles.backdrop}><View style={styles.card}>
      <View style={styles.titleRow}>
        <View>
          <Text style={styles.title}>Choose date</Text>
          <Text style={styles.selectedDate}>{formatDate(value)}</Text>
        </View>
        <TouchableOpacity accessibilityLabel="Close calendar" style={styles.closeButton} onPress={onClose}><Ionicons name="close" size={20} color={theme.textMuted} /></TouchableOpacity>
      </View>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Previous month" style={styles.iconButton} onPress={() => onChangeMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Ionicons name="chevron-back" size={20} color={theme.text} /></TouchableOpacity>
        <Text style={styles.month}>{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Text>
        <TouchableOpacity accessibilityLabel="Next month" style={styles.iconButton} onPress={() => onChangeMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Ionicons name="chevron-forward" size={20} color={theme.text} /></TouchableOpacity>
      </View>
      <View style={styles.grid}>{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => <Text key={day} style={styles.weekday}>{day}</Text>)}</View>
      <View style={styles.grid}>{getCalendarDays(month).map((day, index) => {
        if (!day) return <View key={`empty-${index}`} style={styles.day} />;
        const selected = day.toDateString() === value.toDateString();
        const today = day.toDateString() === new Date().toDateString();
        return <TouchableOpacity accessibilityLabel={`${formatDate(day)}${today ? ', today' : ''}${selected ? ', selected' : ''}`} key={day.toISOString()} style={styles.day} onPress={() => onSelect(day)}><View style={[styles.dayCircle, today && styles.today, selected && styles.selectedDay]}><Text style={[styles.dayText, today && styles.todayDayText, selected && styles.selectedText]}>{day.getDate()}</Text>{today ? <View style={[styles.todayDot, selected && styles.selectedTodayDot]} /> : null}</View></TouchableOpacity>;
      })}</View>
      <View style={styles.footer}>
        <TouchableOpacity style={styles.todayButton} onPress={() => onSelect(new Date())}><Text style={styles.todayText}>Today</Text></TouchableOpacity>
        <TouchableOpacity style={styles.cancel} onPress={onClose}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
      </View>
    </View></View>
  </Modal>;
}

const createStyles = (theme: Theme) => StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18, backgroundColor: 'rgba(0,0,0,0.62)' },
  card: { width: '100%', maxWidth: 370, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 13, borderBottomWidth: 1, borderBottomColor: theme.border },
  title: { color: theme.text, fontSize: 16, fontWeight: '900' },
  selectedDate: { color: theme.primary, fontSize: 12, fontWeight: '800', marginTop: 2 },
  closeButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 11, marginBottom: 5 },
  iconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: theme.background },
  month: { color: theme.text, fontSize: 15, fontWeight: '900' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.2857%', paddingVertical: 9, color: theme.textMuted, fontSize: 10, fontWeight: '900', textAlign: 'center' },
  day: { width: '14.2857%', height: 44, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19 },
  today: { borderWidth: 1, borderColor: theme.primary },
  selectedDay: { backgroundColor: theme.primary },
  dayText: { color: theme.text, fontSize: 13, fontWeight: '700' },
  todayDayText: { color: theme.primary, fontWeight: '900' },
  selectedText: { color: theme.white, fontWeight: '900' },
  todayDot: { position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: theme.primary },
  selectedTodayDot: { backgroundColor: theme.white },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.border },
  todayButton: { minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, backgroundColor: theme.primarySoft },
  todayText: { color: theme.primary, fontSize: 12, fontWeight: '900' },
  cancel: { minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10 },
  cancelText: { color: theme.textMuted, fontSize: 12, fontWeight: '800' },
});
