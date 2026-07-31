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
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../services/api';
import { useQueryClient } from '@tanstack/react-query';
import QRCode from 'react-native-qrcode-svg';
import { currencySymbol } from '../../utils/currency';
import { THEME } from '../../ui/theme';

export default function AddSettlementScreen() {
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
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} keyboardShouldPersistTaps="handled">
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
          placeholderTextColor={THEME.textMuted}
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
          placeholderTextColor={THEME.textMuted}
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

        <TouchableOpacity style={styles.submitButton} onPress={handleSettle} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.submitButtonText}>Confirm Repayment</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  contentContainer: {
    padding: 12,
    paddingBottom: 24,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: THEME.text,
    marginBottom: 20,
    textAlign: 'center',
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
  },
  transRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  userLabel: {
    color: THEME.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  arrow: {
    color: THEME.accent,
    marginHorizontal: 10,
    fontWeight: '600',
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
    paddingVertical: 8,
    fontSize: 15,
    marginBottom: 12,
  },
  methodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  methodButton: {
    flex: 1,
    minHeight: 40,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 6,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  methodButtonActive: {
    borderColor: THEME.primary,
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  methodText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: 'bold',
  },
  methodTextActive: {
    color: THEME.primary,
  },
  submitButton: {
    backgroundColor: THEME.primary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  upiContainer: {
    padding: 12,
    backgroundColor: '#12121E',
    borderColor: THEME.primary,
    borderWidth: 1,
    borderRadius: 12,
    marginTop: 6,
    marginBottom: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  brandIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.primary,
    marginRight: 10,
  },
  brandIconText: { color: '#FFFFFF', fontWeight: '900', fontSize: 11 },
  brandCopy: { flex: 1 },
  brandName: { color: THEME.text, fontWeight: '800', fontSize: 14 },
  brandTagline: { color: THEME.textMuted, fontSize: 10, marginTop: 1 },
  upiBody: { flexDirection: 'row', alignItems: 'center' },
  upiDetails: { flex: 1, marginLeft: 12 },
  scanTitle: { color: THEME.text, fontSize: 16, fontWeight: '800' },
  qrFrame: {
    width: 150,
    height: 150,
    padding: 7,
    backgroundColor: '#fff',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 4,
  },
  qrLogo: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrLogoText: { color: '#FFFFFF', fontWeight: '900', fontSize: 9 },
  paymentAmount: { color: THEME.text, fontSize: 18, fontWeight: '800' },
  upiId: { color: THEME.accent, fontSize: 11, fontWeight: '600', marginTop: 5 },
  upiPayBtn: {
    backgroundColor: '#14B8A6',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 6,
    marginTop: 10,
  },
  upiPayBtnText: {
    color: '#0F0F1A',
    fontWeight: 'bold',
    fontSize: 11,
  },
  upiHintText: {
    color: THEME.textMuted,
    fontSize: 11,
    marginTop: 6,
  },
});
