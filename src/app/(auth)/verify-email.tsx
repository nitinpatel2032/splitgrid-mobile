import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const THEME = {
  background: '#0F0F1A',
  card: '#171725',
  border: '#292942',
  primary: '#6366F1',
  accent: '#14B8A6',
  text: '#F3F4F6',
  textMuted: '#9CA3AF',
};

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams();
  const email = (params.email as string) || 'user@example.com';
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  
  const router = useRouter();
  const loginStore = useAuthStore((state) => state.login);

  const handleVerify = async () => {
    if (code.length !== 6) {
      Alert.alert('Error', 'Please enter the 6-digit verification code');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/verify-email', { email, code });
      const { accessToken, refreshToken, user } = response.data.data;

      // Update Zustand Auth Store
      loginStore(user, accessToken, refreshToken);
      Alert.alert('Success', 'Email verified successfully! Welcome to SplitGrid.');

      router.replace('/(tabs)/dashboard');
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.message || 'Verification failed';
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Confirm Your Email</Text>
        <Text style={styles.description}>
          We sent a 6-digit verification code to <Text style={{ color: THEME.accent, fontWeight: 'bold' }}>{email}</Text>. Please enter it below.
        </Text>

        <TextInput
          style={styles.codeInput}
          placeholder="000000"
          placeholderTextColor={THEME.textMuted}
          keyboardType="number-pad"
          maxLength={6}
          value={code}
          onChangeText={setCode}
        />

        <TouchableOpacity style={styles.button} onPress={handleVerify} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.buttonText}>Verify & Continue</Text>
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
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: THEME.text,
    marginBottom: 10,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: THEME.textMuted,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  codeInput: {
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    color: THEME.accent,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 8,
    marginBottom: 20,
  },
  button: {
    backgroundColor: THEME.primary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
