import React from 'react';
import { Image, Modal, Text, TouchableOpacity, View } from 'react-native';
import { authenticatedImageSource } from '../../../services/api';
import { createStyles } from '../screens/add.styles';
import { useThemedStyles } from '../../../ui/theme';
import { CalendarDatePicker } from '../../../ui/CalendarDatePicker';

interface ExpenseFormModalsModel {
  showCalendar: boolean;
  setShowCalendar: (visible: boolean) => void;
  calendarMonth: Date;
  setCalendarMonth: (month: Date) => void;
  date: Date;
  setDate: (date: Date) => void;
  showReceiptPreview: boolean;
  setShowReceiptPreview: (visible: boolean) => void;
  receiptUrl: string;
  setReceiptUrl: (url: string) => void;
}

export function ExpenseFormModals({ model }: { model: ExpenseFormModalsModel }) {
  const styles = useThemedStyles(createStyles);
  const { showCalendar, setShowCalendar, calendarMonth, setCalendarMonth, date, setDate, showReceiptPreview, setShowReceiptPreview, receiptUrl, setReceiptUrl } = model;
  return <>
    <CalendarDatePicker
      visible={showCalendar}
      value={date}
      month={calendarMonth}
      onChangeMonth={setCalendarMonth}
      onClose={() => setShowCalendar(false)}
      onSelect={(day) => {
        const selected = new Date(day);
        selected.setHours(date.getHours(), date.getMinutes(), 0, 0);
        setDate(selected);
        setShowCalendar(false);
      }}
    />
    <Modal visible={showReceiptPreview} transparent animationType="fade" onRequestClose={() => setShowReceiptPreview(false)}>
      <View style={styles.receiptModalOverlay}>
        <View style={styles.receiptModalCard}>
          <Image source={authenticatedImageSource(receiptUrl)} style={styles.receiptModalImage} resizeMode="contain" />
          <View style={styles.receiptModalActions}>
            <TouchableOpacity style={styles.receiptModalButton} onPress={() => setShowReceiptPreview(false)}>
              <Text style={styles.receiptModalButtonText}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.receiptModalButton, styles.receiptRemoveButton]} onPress={() => { setReceiptUrl(''); setShowReceiptPreview(false); }}>
              <Text style={styles.receiptRemoveText}>Remove</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  </>;
}
