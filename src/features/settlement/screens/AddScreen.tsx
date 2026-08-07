import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { useQueryClient } from '@tanstack/react-query';
import QRCode from 'react-native-qrcode-svg';
import { currencySymbol } from '../../../utils/currency';

import { createStyles } from './add.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function AddSettlementScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams();
  const router = useRouter();
  
  const toUpiId = (params.toUpiId as string) || '';
  const currency = (params.currency as string) || 'INR';

  const debt = {
    from: (params.from as string) || 'u2',
    fromName: (params.fromName as string) || 'Aarav Sharma',
    to: (params.to as string) || 'u1',
    toName: (params.toName as string) || 'Nitin (You)',
    amount: parseInt((params.amount as string) || '8000', 10),
  };

  const [amountStr, setAmountStr] = useState((debt.amount / 100).toFixed(2));
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer'>(
    toUpiId && currency === 'INR' ? 'upi' : 'cash'
  );
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const parsedAmount = parseFloat(amountStr);
  const canSubmit = Number.isFinite(parsedAmount) && parsedAmount > 0 && !loading;
  
  const queryClient = useQueryClient();

  const handleSettle = async () => {
    const val = parseFloat(amountStr);
    if (isNaN(val) || val <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    const amountMinor = Math.round(val * 100);
    setLoading(true);

    try {
      await api.post('/settlements', {
        groupId: (params.groupId as string) || undefined,
        senderId: debt.from,
        receiverId: debt.to,
        amount: amountMinor,
        currency,
        paymentMethod,
        notes,
      });

      Alert.alert('Success', 'Repayment logged successfully!');
      
      // Invalidate queries to refresh balance displays
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group-balances'] });

      router.back();
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.message || 'Settlement failed';
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
    <ScrollView contentContainerStyle={styles.contentContainer} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <View style={styles.transRow}>
          <Text style={styles.userLabel}>{debt.fromName}</Text>
          <Text style={styles.arrow}>paid</Text>
          <Text style={styles.userLabel}>{debt.toName}</Text>
        </View>

        <Text style={styles.label}>Amount</Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor={theme.textMuted}
          keyboardType="decimal-pad"
          value={amountStr}
          onChangeText={setAmountStr}
        />

        <Text style={styles.label}>Payment Method</Text>
        <View style={styles.methodRow}>
          {(currency === 'INR' ? ['cash', 'upi', 'bank_transfer'] : ['cash', 'bank_transfer']).map((method) => (
            <TouchableOpacity
              key={method}
              style={[
                styles.methodButton,
                paymentMethod === method && styles.methodButtonActive,
              ]}
              onPress={() => setPaymentMethod(method as any)}
            >
              <Text
                style={[
                  styles.methodText,
                  paymentMethod === method && styles.methodTextActive,
                ]}
              >
                {method.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Notes (Optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Settle dinner split"
          placeholderTextColor={theme.textMuted}
          value={notes}
          onChangeText={setNotes}
        />

        {paymentMethod === 'upi' && currency === 'INR' && (
          <View style={{ marginBottom: 12 }}>
            {toUpiId ? (
              (() => {
                const currentAmount = parseFloat(amountStr) || 0;
                const upiUrl = `upi://pay?pa=${toUpiId}&pn=${encodeURIComponent(debt.toName)}&am=${currentAmount.toFixed(2)}&cu=INR`;
                return (
                  <View style={styles.upiContainer}>
                    <View style={styles.brandRow}>
                      <View style={styles.brandIcon}><Text style={styles.brandIconText}>SG</Text></View>
                      <View style={styles.brandCopy}>
                        <Text style={styles.brandName}>SplitGrid</Text>
                        <Text style={styles.brandTagline}>Pay {debt.toName} securely</Text>
                      </View>
                      <Text style={styles.paymentAmount}>{currencySymbol(currency)}{currentAmount.toFixed(2)}</Text>
                    </View>

                    <View style={styles.upiBody}>
                      <View style={styles.qrFrame}>
                        <QRCode
                          value={upiUrl}
                          size={136}
                          color="#10101A"
                          backgroundColor="#FFFFFF"
                          ecl="H"
                        />
                        <View pointerEvents="none" style={styles.qrLogo}>
                          <Text style={styles.qrLogoText}>SG</Text>
                        </View>
                      </View>
                      <View style={styles.upiDetails}>
                        <Text style={styles.scanTitle}>Scan to pay</Text>
                        <Text style={styles.upiId} numberOfLines={2}>{toUpiId}</Text>
                        <Text style={styles.upiHintText}>Use any UPI app or pay directly.</Text>
                        <TouchableOpacity
                          style={styles.upiPayBtn}
                          onPress={() => {
                            Linking.openURL(upiUrl).catch(() => {
                              Alert.alert('Error', 'No UPI payment app found on your device.');
                            });
                          }}
                        >
                          <Text style={styles.upiPayBtnText}>Pay in UPI app</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })()
            ) : (
              <View style={styles.upiContainer}>
                <Text style={styles.upiHintText}>
                  Recipient hasn't set their UPI ID in profile yet. Please pay via other modes or ask them to add UPI ID.
                </Text>
              </View>
            )}
          </View>
        )}

        <TouchableOpacity style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]} onPress={handleSettle} disabled={!canSubmit}>
          {loading ? (
            <ActivityIndicator color={theme.white} />
          ) : (
            <Text style={styles.submitButtonText}>Confirm Repayment</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
