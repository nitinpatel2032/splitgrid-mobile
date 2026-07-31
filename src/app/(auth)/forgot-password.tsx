import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../services/api';
import { THEME } from '../../ui/theme';

type Step = 'email' | 'otp' | 'password';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const requestCode = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) return Alert.alert('Valid email required', 'Enter your SplitGrid account email.');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: normalizedEmail });
      setEmail(normalizedEmail);
      setStep('otp');
    } catch (error: any) {
      Alert.alert('Unable to send code', error.response?.data?.error || 'Please try again.');
    } finally { setLoading(false); }
  };

  const verifyCode = async () => {
    if (!/^\d{6}$/.test(code)) return Alert.alert('Invalid code', 'Enter the six-digit code from your email.');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/verify-reset-otp', { email, code });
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

  const titles = { email: 'Forgot password?', otp: 'Enter email code', password: 'Create new password' };
  const descriptions = {
    email: 'We will send a six-digit verification code to your email.',
    otp: `Enter the code sent to ${email}. It expires in 15 minutes.`,
    password: 'Choose a strong password with at least eight characters.',
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.logo}>Split<Text style={styles.logoAccent}>Grid</Text></Text>
        <View style={styles.card}>
          <View style={styles.steps}>
            {(['email', 'otp', 'password'] as Step[]).map((value, index) => (
              <View key={value} style={[styles.stepDot, value === step && styles.stepDotActive, index < ['email', 'otp', 'password'].indexOf(step) && styles.stepDotComplete]} />
            ))}
          </View>
          <Text style={styles.title}>{titles[step]}</Text>
          <Text style={styles.description}>{descriptions[step]}</Text>

          {step === 'email' && <>
            <Text style={styles.label}>Email address</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="yourname@example.com" placeholderTextColor={THEME.textMuted} />
            <TouchableOpacity style={styles.button} onPress={requestCode} disabled={loading}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send verification code</Text>}</TouchableOpacity>
          </>}

          {step === 'otp' && <>
            <Text style={styles.label}>Six-digit code</Text>
            <TextInput style={[styles.input, styles.otp]} value={code} onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} placeholder="000000" placeholderTextColor={THEME.textMuted} />
            <TouchableOpacity style={styles.button} onPress={verifyCode} disabled={loading}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Verify code</Text>}</TouchableOpacity>
            <TouchableOpacity style={styles.secondary} onPress={requestCode} disabled={loading}><Text style={styles.link}>Resend code</Text></TouchableOpacity>
          </>}

          {step === 'password' && <>
            <Text style={styles.label}>New password</Text>
            <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="Minimum 8 characters" placeholderTextColor={THEME.textMuted} />
            <Text style={styles.label}>Confirm password</Text>
            <TextInput style={styles.input} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholder="Enter password again" placeholderTextColor={THEME.textMuted} />
            <TouchableOpacity style={styles.button} onPress={resetPassword} disabled={loading}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Change password</Text>}</TouchableOpacity>
          </>}
        </View>
        <TouchableOpacity style={styles.back} onPress={() => router.replace('/(auth)/login')}><Text style={styles.link}>Back to log in</Text></TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  logo: { color: THEME.text, fontSize: 30, fontWeight: '900', textAlign: 'center', marginBottom: 24 },
  logoAccent: { color: THEME.accent },
  card: { padding: 22, borderRadius: 14, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  steps: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginBottom: 18 },
  stepDot: { width: 24, height: 4, borderRadius: 2, backgroundColor: THEME.border },
  stepDotActive: { backgroundColor: THEME.primary },
  stepDotComplete: { backgroundColor: THEME.success },
  title: { color: THEME.text, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  description: { color: THEME.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7, marginBottom: 22 },
  label: { color: THEME.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6 },
  input: { minHeight: 48, paddingHorizontal: 13, marginBottom: 15, borderRadius: 9, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.background, color: THEME.text, fontSize: 15 },
  otp: { textAlign: 'center', letterSpacing: 10, fontSize: 22, fontWeight: '800' },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 3, borderRadius: 9, backgroundColor: THEME.primary },
  buttonText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  secondary: { alignItems: 'center', paddingTop: 17 },
  back: { alignItems: 'center', padding: 18 },
  link: { color: THEME.accent, fontSize: 13, fontWeight: '800' },
});
