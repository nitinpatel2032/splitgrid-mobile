import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Share,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';

const THEME = {
  background: '#0F0F1A',
  card: '#171725',
  border: '#292942',
  primary: '#6366F1',
  accent: '#14B8A6',
  text: '#F3F4F6',
  textMuted: '#9CA3AF',
  success: '#10B981',
  warning: '#F59E0B',
};

export default function BillSplitterScreen() {
  const router = useRouter();

  const [billAmount, setBillAmount] = useState('');
  const [taxPercent, setTaxPercent] = useState('0');
  const [tipPercent, setTipPercent] = useState('10');
  const [numPeople, setNumPeople] = useState(2);

  // Computations
  const base = parseFloat(billAmount) || 0;
  const taxRate = parseFloat(taxPercent) || 0;
  const tipRate = parseFloat(tipPercent) || 0;

  const taxAmount = base * (taxRate / 100);
  const tipAmount = base * (tipRate / 100);
  const totalAmount = base + taxAmount + tipAmount;
  const shareAmount = numPeople > 0 ? totalAmount / numPeople : 0;

  const handleShare = async () => {
    if (base <= 0) {
      Alert.alert('Empty Bill', 'Please enter a bill amount to share split details.');
      return;
    }

    const message = `SplitGrid Quick Bill Split 🧮\n\n` +
      `• Base Bill: ₹${base.toFixed(2)}\n` +
      `• Tax (${taxPercent}%): ₹${taxAmount.toFixed(2)}\n` +
      `• Tip (${tipPercent}%): ₹${tipAmount.toFixed(2)}\n` +
      `-----------------------------\n` +
      `• Total Amount: ₹${totalAmount.toFixed(2)}\n` +
      `• Members count: ${numPeople} people\n` +
      `• Share per member: ₹${shareAmount.toFixed(2)} each\n\n` +
      `Shared via SplitGrid.`;

    try {
      await Share.share({
        message,
        title: 'Quick Bill Split Details',
      });
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to share details');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>◀ Go Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Quick Split 🧮</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.label}>Bill Base Amount (₹)</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor={THEME.textMuted}
            keyboardType="decimal-pad"
            value={billAmount}
            onChangeText={setBillAmount}
          />

          <View style={styles.splitRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>Tax (%)</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor={THEME.textMuted}
                keyboardType="numeric"
                value={taxPercent}
                onChangeText={setTaxPercent}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.label}>Tip (%)</Text>
              <TextInput
                style={styles.input}
                placeholder="10"
                placeholderTextColor={THEME.textMuted}
                keyboardType="numeric"
                value={tipPercent}
                onChangeText={setTipPercent}
              />
            </View>
          </View>

          {/* Quick Tip selectors */}
          <View style={styles.tipRow}>
            {['0', '5', '10', '15', '20'].map((val) => (
              <TouchableOpacity
                key={val}
                style={[styles.tipBtn, tipPercent === val && styles.tipBtnActive]}
                onPress={() => setTipPercent(val)}
              >
                <Text style={[styles.tipBtnText, tipPercent === val && styles.tipBtnTextActive]}>
                  {val}%
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Number of People Counter */}
          <Text style={styles.label}>Split Between</Text>
          <View style={styles.counterRow}>
            <TouchableOpacity
              style={styles.counterBtn}
              onPress={() => setNumPeople(Math.max(1, numPeople - 1))}
            >
              <Text style={styles.counterBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.counterVal}>{numPeople} people</Text>
            <TouchableOpacity
              style={styles.counterBtn}
              onPress={() => setNumPeople(numPeople + 1)}
            >
              <Text style={styles.counterBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Calculation Result Sheet */}
        <View style={[styles.card, { marginTop: 16, backgroundColor: '#1E1E30' }]}>
          <Text style={styles.resultHeader}>Breakdown Summary</Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Base Amount</Text>
            <Text style={styles.summaryValue}>₹{base.toFixed(2)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tax Amount ({taxPercent}%)</Text>
            <Text style={styles.summaryValue}>₹{taxAmount.toFixed(2)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tip Amount ({tipPercent}%)</Text>
            <Text style={styles.summaryValue}>₹{tipAmount.toFixed(2)}</Text>
          </View>

          <View style={[styles.summaryRow, styles.dividerRow]}>
            <Text style={styles.totalLabel}>Grand Total</Text>
            <Text style={styles.totalValue}>₹{totalAmount.toFixed(2)}</Text>
          </View>

          <View style={styles.shareBoxContainer}>
            <Text style={styles.shareLabel}>Individual Share</Text>
            <Text style={styles.shareValue}>₹{shareAmount.toFixed(2)}</Text>
            <Text style={styles.shareSubtext}>each (for {numPeople} members)</Text>
          </View>

          <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
            <Text style={styles.shareBtnText}>📤 Share Split Details</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
    paddingTop: 48,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  backText: {
    color: THEME.accent,
    fontWeight: 'bold',
    fontSize: 14,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
    color: THEME.text,
    marginRight: 60,
  },
  scrollContent: {
    padding: 16,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
  },
  label: {
    fontSize: 12,
    color: THEME.textMuted,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    color: THEME.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
  },
  splitRow: {
    flexDirection: 'row',
  },
  tipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  tipBtn: {
    flex: 1,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 6,
    alignItems: 'center',
    marginHorizontal: 3,
  },
  tipBtnActive: {
    borderColor: THEME.accent,
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
  },
  tipBtnText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: 'bold',
  },
  tipBtnTextActive: {
    color: THEME.accent,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  counterBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterBtnText: {
    color: THEME.text,
    fontSize: 20,
    fontWeight: 'bold',
  },
  counterVal: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: 'bold',
    marginHorizontal: 24,
  },
  resultHeader: {
    fontSize: 15,
    fontWeight: 'bold',
    color: THEME.text,
    marginBottom: 14,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  summaryLabel: {
    color: THEME.textMuted,
    fontSize: 13,
  },
  summaryValue: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '600',
  },
  dividerRow: {
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    marginTop: 8,
    paddingTop: 12,
  },
  totalLabel: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: 'bold',
  },
  totalValue: {
    color: THEME.accent,
    fontSize: 16,
    fontWeight: 'bold',
  },
  shareBoxContainer: {
    backgroundColor: THEME.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
    alignItems: 'center',
    marginVertical: 14,
  },
  shareLabel: {
    color: THEME.textMuted,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  shareValue: {
    color: THEME.success,
    fontSize: 24,
    fontWeight: 'bold',
    marginVertical: 4,
  },
  shareSubtext: {
    color: THEME.textMuted,
    fontSize: 11,
  },
  shareBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  shareBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: 'bold',
  },
});
