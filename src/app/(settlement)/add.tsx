import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
  Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../services/api';
import { useQueryClient } from '@tanstack/react-query';

const THEME = {
  background: '#0F0F1A',
  card: '#171725',
  border: '#292942',
  primary: '#6366F1',
  accent: '#14B8A6',
  text: '#F3F4F6',
  textMuted: '#9CA3AF',
};

export default function AddSettlementScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  
  const toUpiId = (params.toUpiId as string) || '';

  const debt = {
    from: (params.from as string) || 'u2',
    fromName: (params.fromName as string) || 'Aarav Sharma',
    to: (params.to as string) || 'u1',
    toName: (params.toName as string) || 'Nitin (You)',
    amount: parseInt((params.amount as string) || '8000', 10),
  };

  const [amountStr, setAmountStr] = useState((debt.amount / 100).toFixed(2));
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer'>(
    toUpiId ? 'upi' : 'cash'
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
        senderId: debt.from,
        receiverId: debt.to,
        amount: amountMinor,
        currency: 'INR',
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
    <View style={styles.container}>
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
          {['cash', 'upi', 'bank_transfer'].map((method) => (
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

        {paymentMethod === 'upi' && (
          <View style={{ marginBottom: 12 }}>
            {toUpiId ? (
              (() => {
                const currentAmount = parseFloat(amountStr) || 0;
                const upiUrl = `upi://pay?pa=${toUpiId}&pn=${encodeURIComponent(debt.toName)}&am=${currentAmount.toFixed(2)}&cu=INR`;
                const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiUrl)}`;

                return (
                  <View style={styles.upiContainer}>
                    <Text style={styles.upiHintText}>Scan QR to pay {debt.toName}</Text>
                    <Image
                      source={{ uri: qrCodeUrl }}
                      style={styles.qrCodeImage}
                    />
                    <TouchableOpacity
                      style={styles.upiPayBtn}
                      onPress={() => {
                        Linking.openURL(upiUrl).catch(() => {
                          Alert.alert('Error', 'No UPI payment app found on your device.');
                        });
                      }}
                    >
                      <Text style={styles.upiPayBtnText}>⚡ Pay via UPI App</Text>
                    </TouchableOpacity>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
    padding: 16,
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
    padding: 20,
  },
  transRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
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
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
  },
  methodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  methodButton: {
    flex: 1,
    paddingVertical: 8,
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
    marginTop: 10,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  upiContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#171725',
    borderColor: '#292942',
    borderWidth: 1,
    borderRadius: 8,
    marginVertical: 12,
  },
  qrCodeImage: {
    width: 140,
    height: 140,
    marginBottom: 10,
    backgroundColor: '#fff',
    borderRadius: 6,
  },
  upiPayBtn: {
    backgroundColor: '#14B8A6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    marginTop: 4,
  },
  upiPayBtnText: {
    color: '#0F0F1A',
    fontWeight: 'bold',
    fontSize: 13,
  },
  upiHintText: {
    color: '#9CA3AF',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
    fontStyle: 'italic',
  },
});
