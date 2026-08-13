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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { currencyLabel, currencySymbol, formatMoney, SUPPORTED_CURRENCIES, SupportedCurrency } from '../../../utils/currency';

import { createStyles } from './bill-splitter.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function BillSplitterScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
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
  const canShare = base > 0 && numPeople > 0;

  const handleShare = async () => {
    if (base <= 0) {
      Alert.alert('Empty Bill', 'Please enter a bill amount to share split details.');
      return;
    }

    const calculationLine = completedCalculation || `${base}`;
    const message = `SplitGrid Bill Calculation (${currencyLabel(currency)}) 🧮\n\n` +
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
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.label}>Currency</Text>
          <View style={styles.currencyRow}>
            {SUPPORTED_CURRENCIES.map((item) => (
              <TouchableOpacity key={item} style={[styles.currencyButton, currency === item && styles.currencyButtonActive]} onPress={() => setCurrency(item)}>
                <Text style={[styles.currencyButtonText, currency === item && styles.currencyButtonTextActive]}>{currencyLabel(item)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Amount ({currencySymbol(currency)})</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor={theme.textMuted}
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
            placeholderTextColor={theme.textMuted}
            keyboardType="numeric"
            value={taxPercent}
            onChangeText={setTaxPercent}
          />

          {/* Number of People Counter */}
          <Text style={styles.label}>Split Between</Text>
          <View style={styles.counterRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Decrease number of people"
              style={styles.counterBtn}
              onPress={() => setNumPeople(Math.max(1, numPeople - 1))}
            >
              <Text style={styles.counterBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.counterVal}>{numPeople} people</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Increase number of people"
              style={styles.counterBtn}
              onPress={() => setNumPeople(numPeople + 1)}
            >
              <Text style={styles.counterBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Calculation Result Sheet */}
        <View style={[styles.card, styles.resultCard]}>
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

          <TouchableOpacity style={[styles.shareBtn, !canShare && styles.shareBtnDisabled]} onPress={handleShare} disabled={!canShare}>
            <Text style={styles.shareBtnText}>📤 Share Split Details</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
