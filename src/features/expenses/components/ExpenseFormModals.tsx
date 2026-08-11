import React from 'react';
import { Image, Modal, Text, TouchableOpacity, View } from 'react-native';
import { authenticatedImageSource } from '../../../services/api';
import { getCalendarDays } from '../utils/calendar';
import { createStyles } from '../screens/add.styles';
import { useThemedStyles } from '../../../ui/theme';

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
  return <><Modal
          visible={showCalendar}
          transparent
          animationType="fade"
          onRequestClose={() => setShowCalendar(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.calendarCard}>
              {/* Header row: Month & Year selection with Left/Right Nav arrows */}
              <View style={styles.calendarHeaderRow}>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}>
                  <Text style={styles.navArrow}>◀</Text>
                </TouchableOpacity>
                <Text style={styles.calendarMonthName}>
                  {calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Next month" onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>
                  <Text style={styles.navArrow}>▶</Text>
                </TouchableOpacity>
              </View>

              {/* Days of Week Row */}
              <View style={styles.weekdaysRow}>
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((wd) => (
                  <Text key={wd} style={styles.weekdayLabel}>{wd}</Text>
                ))}
              </View>

              {/* Days Grid */}
              <View style={styles.daysGrid}>
                {getCalendarDays(calendarMonth).map((day, idx) => {
                  if (!day) return <View key={`empty-${idx}`} style={styles.dayBoxEmpty} />;
                  const isSelected = day.toDateString() === date.toDateString();
                  const isToday = day.toDateString() === new Date().toDateString();

                  return (
                    <TouchableOpacity
                      key={day.toISOString()}
                      style={[
                        styles.dayBox,
                        isSelected && styles.dayBoxSelected,
                        isToday && !isSelected && styles.dayBoxToday,
                      ]}
                      onPress={() => {
                        const selected = new Date(day);
                        selected.setHours(date.getHours(), date.getMinutes(), 0, 0);
                        setDate(selected);
                        setShowCalendar(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          isSelected && styles.dayTextSelected,
                          isToday && !isSelected && styles.dayTextToday,
                        ]}
                      >
                        {day.getDate()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Footer close button */}
              <TouchableOpacity style={styles.closeBtn} onPress={() => setShowCalendar(false)}>
                <Text style={styles.closeBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showReceiptPreview}
          transparent
          animationType="fade"
          onRequestClose={() => setShowReceiptPreview(false)}
        >
          <View style={styles.receiptModalOverlay}>
            <View style={styles.receiptModalCard}>
              <Image source={authenticatedImageSource(receiptUrl)} style={styles.receiptModalImage} resizeMode="contain" />
              <View style={styles.receiptModalActions}>
                <TouchableOpacity style={styles.receiptModalButton} onPress={() => setShowReceiptPreview(false)}>
                  <Text style={styles.receiptModalButtonText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.receiptModalButton, styles.receiptRemoveButton]}
                  onPress={() => {
                    setReceiptUrl('');
                    setShowReceiptPreview(false);
                  }}
                >
                  <Text style={styles.receiptRemoveText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal></>;
}
