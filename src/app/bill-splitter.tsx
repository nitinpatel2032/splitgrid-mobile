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
import { currencySymbol, formatMoney, SUPPORTED_CURRENCIES, SupportedCurrency } from '../utils/currency';
import { THEME } from '../ui/theme';

export default function BillSplitterScreen() {
  const [billAmount, setBillAmount] = useState('');
  const [taxPercent, setTaxPercent] = useState('0');
  const [numPeople, setNumPeople] = useState(2);
  const [currency, setCurrency] = useState<SupportedCurrency>('INR');
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [pendingOperator, setPendingOperator] = useState<string | null>(null);
  const [replaceAmount, setReplaceAmount] = useState(false);
  const [calculationExpression, setCalculationExpression] = useState('');
  const [completedCalculation, setCompletedCalculation] = useState('');
  const [showCalculator, setShowCalculator] = useState(false);

  const calculate = (left: number, right: number, operator: string) => {
    if (operator === '+') return left + right;
    if (operator === '-') return left - right;
    if (operator === '×') return left * right;
    if (operator === '÷') return right === 0 ? left : left / right;
    return right;
  };

  const handleCalculatorKey = (key: string) => {
    if (/^\d+$/.test(key)) {
      setCalculationExpression((current) =>
        replaceAmount && storedValue === null ? key : `${current}${key}`
      );
      if (replaceAmount && storedValue === null) setCompletedCalculation('');
      setBillAmount((current) => (replaceAmount || current === '0' ? key : `${current}${key}`));
      setReplaceAmount(false);
      return;
    }

    if (key === '.') {
      setCalculationExpression((current) => {
        if (replaceAmount && storedValue === null) return '0.';
        const currentOperand = current.split(/[+\-×÷]/).pop() || '';
        return currentOperand.includes('.') ? current : `${current}${currentOperand ? '.' : '0.'}`;
      });
      if (replaceAmount && storedValue === null) setCompletedCalculation('');
      setBillAmount((current) => {
        if (replaceAmount) return '0.';
        return current.includes('.') ? current : `${current || '0'}.`;
      });
      setReplaceAmount(false);
      return;
    }

    if (key === 'C') {
      setBillAmount('');
      setStoredValue(null);
      setPendingOperator(null);
      setReplaceAmount(false);
      setCalculationExpression('');
      setCompletedCalculation('');
      return;
    }

    if (key === '⌫') {
      if (!replaceAmount) {
        setBillAmount((current) => current.slice(0, -1));
        setCalculationExpression((current) => current.slice(0, -1));
      }
      return;
    }

    const currentValue = parseFloat(billAmount) || 0;
    if (key === '=') {
      if (storedValue !== null && pendingOperator) {
        const result = Number(calculate(storedValue, currentValue, pendingOperator).toFixed(2));
        setBillAmount(String(result));
        setCompletedCalculation(`${calculationExpression}=${result}`);
        setStoredValue(null);
        setPendingOperator(null);
        setReplaceAmount(true);
      }
      return;
    }

    if (['+', '-', '×', '÷'].includes(key)) {
      const nextValue = storedValue !== null && pendingOperator && !replaceAmount
        ? calculate(storedValue, currentValue, pendingOperator)
        : currentValue;
      setBillAmount(String(Number(nextValue.toFixed(2))));
      setStoredValue(nextValue);
      setPendingOperator(key);
      setReplaceAmount(true);
      setCalculationExpression((current) => {
        const start = current || String(currentValue);
        return /[+\-×÷]$/.test(start) ? `${start.slice(0, -1)}${key}` : `${start}${key}`;
      });
      setCompletedCalculation('');
    }
  };

  // Computations
  const base = parseFloat(billAmount) || 0;
  const taxRate = parseFloat(taxPercent) || 0;

  const taxAmount = base * (taxRate / 100);
  const totalAmount = base + taxAmount;
  const shareAmount = numPeople > 0 ? totalAmount / numPeople : 0;

  const handleShare = async () => {
    if (base <= 0) {
      Alert.alert('Empty Bill', 'Please enter a bill amount to share split details.');
      return;
    }

    const calculationLine = completedCalculation || `${base}`;
    const message = `SplitGrid Bill Calculation (${currency}) 🧮\n\n` +
      `• Calculation: ${calculationLine}\n` +
      `• Amount: ${formatMoney(base, currency)}\n` +
      `• Tax (${taxPercent}%): ${formatMoney(taxAmount, currency)}\n` +
      `-----------------------------\n` +
      `• Total: ${formatMoney(base, currency)} + ${formatMoney(taxAmount, currency)} = ${formatMoney(totalAmount, currency)}\n` +
      `• Split between: ${numPeople} people\n` +
      `• Per person: ${formatMoney(totalAmount, currency)} ÷ ${numPeople} = ${formatMoney(shareAmount, currency)}\n\n` +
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
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.label}>Currency</Text>
          <View style={styles.currencyRow}>
            {SUPPORTED_CURRENCIES.map((item) => (
              <TouchableOpacity key={item} style={[styles.currencyButton, currency === item && styles.currencyButtonActive]} onPress={() => setCurrency(item)}>
                <Text style={[styles.currencyButtonText, currency === item && styles.currencyButtonTextActive]}>{currencySymbol(item)} {item}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Amount ({currencySymbol(currency)})</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor={THEME.textMuted}
            showSoftInputOnFocus={false}
            value={completedCalculation || calculationExpression || billAmount}
            onFocus={() => setShowCalculator(true)}
            onPressIn={() => setShowCalculator(true)}
            caretHidden
          />

          {showCalculator && <View style={styles.calculator}>
            {[
              ['C', '⌫', '÷', '×'],
              ['7', '8', '9', '-'],
              ['4', '5', '6', '+'],
              ['1', '2', '3', '='],
              ['00', '0', '.', 'Done'],
            ].map((row, rowIndex) => (
              <View key={rowIndex} style={styles.calculatorRow}>
                {row.map((key, keyIndex) => (
                  <TouchableOpacity
                    key={`${key}-${keyIndex}`}
                    style={[
                      styles.calculatorKey,
                      ['+', '-', '×', '÷'].includes(key) && styles.operatorKey,
                      pendingOperator === key && styles.operatorKeyActive,
                      (key === '=' || key === 'Done') && styles.equalsKey,
                      key === 'C' && styles.clearKey,
                    ]}
                    onPress={() => {
                      if (key === 'Done') {
                        handleCalculatorKey('=');
                        setShowCalculator(false);
                      } else {
                        handleCalculatorKey(key);
                      }
                    }}
                  >
                    <Text style={styles.calculatorKeyText}>{key}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}
          </View>}

          <Text style={styles.label}>Tax (%)</Text>
          <TextInput
            style={styles.input}
            placeholder="0"
            placeholderTextColor={THEME.textMuted}
            keyboardType="numeric"
            value={taxPercent}
            onChangeText={setTaxPercent}
          />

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
            <Text style={styles.summaryLabel}>Amount</Text>
            <Text style={styles.summaryValue}>{formatMoney(base, currency)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tax Amount ({taxPercent}%)</Text>
            <Text style={styles.summaryValue}>{formatMoney(taxAmount, currency)}</Text>
          </View>

          <View style={[styles.summaryRow, styles.dividerRow]}>
            <Text style={styles.totalLabel}>Grand Total</Text>
            <Text style={styles.totalValue}>{formatMoney(totalAmount, currency)}</Text>
          </View>

          <View style={styles.shareBoxContainer}>
            <Text style={styles.shareLabel}>Individual Share</Text>
            <Text style={styles.shareValue}>{formatMoney(shareAmount, currency)}</Text>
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
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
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
  currencyRow: { flexDirection: 'row', marginHorizontal: -4, marginBottom: 16 },
  currencyButton: { flex: 1, marginHorizontal: 4, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: THEME.border, borderRadius: 8 },
  currencyButtonActive: { borderColor: THEME.accent, backgroundColor: 'rgba(20, 184, 166, 0.12)' },
  currencyButtonText: { color: THEME.textMuted, fontSize: 12, fontWeight: '700' },
  currencyButtonTextActive: { color: THEME.accent },
  calculator: {
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 6,
    marginTop: -8,
    marginBottom: 18,
  },
  calculatorRow: {
    flexDirection: 'row',
  },
  calculatorKey: {
    flex: 1,
    height: 44,
    margin: 3,
    borderRadius: 8,
    backgroundColor: THEME.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  operatorKey: {
    backgroundColor: 'rgba(20, 184, 166, 0.18)',
  },
  operatorKeyActive: {
    backgroundColor: THEME.accent,
    borderWidth: 2,
    borderColor: '#5EEAD4',
  },
  equalsKey: {
    backgroundColor: THEME.primary,
  },
  clearKey: {
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
  },
  calculatorKeyText: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '700',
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
