import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';

import { createStyles } from './forgot-password.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

type Step = 'identifier' | 'otp' | 'password';

export default function ForgotPasswordScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [step, setStep] = useState<Step>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const identifierValid = identifier.trim().length >= 3;
  const codeValid = /^\d{6}$/.test(code);
  const passwordValid = password.length >= 8 && password === confirmPassword;

  const requestCode = async () => {
    const normalizedIdentifier = identifier.trim().toLowerCase();
    if (normalizedIdentifier.length < 3) return Alert.alert('Account required', 'Enter your SplitGrid email address or username.');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { identifier: normalizedIdentifier });
      setIdentifier(normalizedIdentifier);
      setStep('otp');
    } catch (error: any) {
      Alert.alert('Unable to send code', error.response?.data?.error || 'Please try again.');
    } finally { setLoading(false); }
  };

  const verifyCode = async () => {
    if (!/^\d{6}$/.test(code)) return Alert.alert('Invalid code', 'Enter the six-digit code from your email.');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/verify-reset-otp', { identifier, code });
      setResetToken(data.data.resetToken);
      setStep('password');
    } catch (error: any) {
      Alert.alert('Verification failed', error.response?.data?.error || 'The code is invalid or expired.');
    } finally { setLoading(false); }
  };

  const resetPassword = async () => {
    if (password.length < 8) return Alert.alert('Password too short', 'Use at least eight characters.');
    if (password !== confirmPassword) return Alert.alert('Passwords do not match', 'Enter the same password twice.');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token: resetToken, password });
      Alert.alert('Password changed', 'Log in with your new password.', [{ text: 'Log in', onPress: () => router.replace('/(auth)/login') }]);
    } catch (error: any) {
      Alert.alert('Reset failed', error.response?.data?.error || 'Request a new code and try again.');
    } finally { setLoading(false); }
  };

  const titles = { identifier: 'Forgot password?', otp: 'Enter email code', password: 'Create new password' };
  const descriptions = {
    identifier: 'Enter your email or username. We will send a six-digit code to your registered email.',
    otp: 'Enter the code sent to your registered email. It expires in 15 minutes.',
    password: 'Choose a strong password with at least eight characters.',
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.logo}>Split<Text style={styles.logoAccent}>Grid</Text></Text>
        <View style={styles.card}>
          <View style={styles.steps}>
            {(['identifier', 'otp', 'password'] as Step[]).map((value, index) => (
              <View key={value} style={[styles.stepDot, value === step && styles.stepDotActive, index < ['identifier', 'otp', 'password'].indexOf(step) && styles.stepDotComplete]} />
            ))}
          </View>
          <Text style={styles.title}>{titles[step]}</Text>
          <Text style={styles.description}>{descriptions[step]}</Text>

          {step === 'identifier' && <>
            <Text style={styles.label}>Email or username</Text>
            <TextInput style={styles.input} value={identifier} onChangeText={setIdentifier} autoCapitalize="none" placeholder="Email address or username" placeholderTextColor={theme.textMuted} />
            <TouchableOpacity style={[styles.button, (!identifierValid || loading) && styles.buttonDisabled]} onPress={requestCode} disabled={!identifierValid || loading}>{loading ? <ActivityIndicator color={theme.white} /> : <Text style={styles.buttonText}>Send verification code</Text>}</TouchableOpacity>
          </>}

          {step === 'otp' && <>
            <Text style={styles.label}>Six-digit code</Text>
            <TextInput style={[styles.input, styles.otp]} value={code} onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} placeholder="000000" placeholderTextColor={theme.textMuted} />
            <TouchableOpacity style={[styles.button, (!codeValid || loading) && styles.buttonDisabled]} onPress={verifyCode} disabled={!codeValid || loading}>{loading ? <ActivityIndicator color={theme.white} /> : <Text style={styles.buttonText}>Verify code</Text>}</TouchableOpacity>
            <TouchableOpacity style={styles.secondary} onPress={requestCode} disabled={loading}><Text style={styles.link}>Resend code</Text></TouchableOpacity>
          </>}

          {step === 'password' && <>
            <Text style={styles.label}>New password</Text>
            <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="Minimum 8 characters" placeholderTextColor={theme.textMuted} />
            <Text style={styles.label}>Confirm password</Text>
            <TextInput style={styles.input} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholder="Enter password again" placeholderTextColor={theme.textMuted} />
            <TouchableOpacity style={[styles.button, (!passwordValid || loading) && styles.buttonDisabled]} onPress={resetPassword} disabled={!passwordValid || loading}>{loading ? <ActivityIndicator color={theme.white} /> : <Text style={styles.buttonText}>Change password</Text>}</TouchableOpacity>
          </>}
        </View>
        <TouchableOpacity style={styles.back} onPress={() => router.replace('/(auth)/login')}><Text style={styles.link}>Back to log in</Text></TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
