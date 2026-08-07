import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { api } from '../../../services/api';
import { useAuthStore } from '../../../store/authStore';

import { createStyles } from './verify-email.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function VerifyEmailScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams();
  const email = (params.email as string) || 'user@example.com';
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  
  const router = useRouter();
  const loginStore = useAuthStore((state) => state.login);
  const canSubmit = /^\d{6}$/.test(code) && !loading;

  const handleVerify = async () => {
    if (code.length !== 6) {
      Alert.alert('Error', 'Please enter the 6-digit verification code');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/verify-email', { email, code });
      const { accessToken, refreshToken, user, joinedGroupIds } = response.data.data;

      // Update Zustand Auth Store
      loginStore(user, accessToken, refreshToken);
      Alert.alert('Success', 'Email verified successfully! Welcome to SplitGrid.');

      if (Array.isArray(joinedGroupIds) && joinedGroupIds.length === 1) {
        router.replace(`/(group)/${joinedGroupIds[0]}`);
      } else {
        router.replace('/(tabs)/dashboard');
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.message || 'Verification failed';
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.title}>Confirm Your Email</Text>
        <Text style={styles.description}>
          We sent a 6-digit verification code to <Text style={{ color: theme.accent, fontWeight: 'bold' }}>{email}</Text>. Please enter it below.
        </Text>

        <TextInput
          style={styles.codeInput}
          placeholder="000000"
          placeholderTextColor={theme.textMuted}
          keyboardType="number-pad"
          maxLength={6}
          value={code}
          onChangeText={setCode}
        />

        <TouchableOpacity style={[styles.button, !canSubmit && styles.buttonDisabled]} onPress={handleVerify} disabled={!canSubmit}>
          {loading ? (
            <ActivityIndicator color={theme.white} />
          ) : (
            <Text style={styles.buttonText}>Verify & Continue</Text>
          )}
        </TouchableOpacity>
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
