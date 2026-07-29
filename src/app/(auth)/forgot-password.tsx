import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../services/api';
import { THEME } from '../../ui/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const router = useRouter();

  const submit = async () => {
    if (!email.trim()) {
      Alert.alert('Email required', 'Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
    } catch (error: any) {
      Alert.alert('Unable to send link', error.response?.data?.error || 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{sent ? 'Check your email' : 'Forgot password?'}</Text>
        <Text style={styles.description}>
          {sent
            ? 'If an account exists for that email, we sent a password reset link. It expires in one hour.'
            : 'Enter your account email and we’ll send you a secure link to choose a new password.'}
        </Text>
        {!sent && (
          <>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="yourname@example.com"
              placeholderTextColor={THEME.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
            <TouchableOpacity style={styles.button} onPress={submit} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send reset link</Text>}
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity style={styles.back} onPress={() => router.replace('/(auth)/login')}>
          <Text style={styles.link}>Back to log in</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background, justifyContent: 'center', padding: 20 },
  card: { backgroundColor: THEME.card, borderRadius: 16, borderWidth: 1, borderColor: THEME.border, padding: 24 },
  title: { color: THEME.text, fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 10 },
  description: { color: THEME.textMuted, fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 24 },
  label: { fontSize: 12, color: THEME.textMuted, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase' },
  input: { backgroundColor: THEME.background, borderColor: THEME.border, borderWidth: 1, borderRadius: 8, color: THEME.text, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  button: { backgroundColor: THEME.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center', marginTop: 18 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  back: { alignItems: 'center', marginTop: 22 },
  link: { color: THEME.accent, fontWeight: 'bold' },
});
