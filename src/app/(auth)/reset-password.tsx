import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../services/api';
import { THEME } from '../../ui/theme';

export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token?: string | string[] }>();
  const resetToken = Array.isArray(token) ? token[0] : token;
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const submit = async () => {
    if (!resetToken) {
      Alert.alert('Invalid link', 'This reset link is missing its token. Request a new one.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Password too short', 'Use at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Please enter the same password twice.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token: resetToken, password });
      Alert.alert('Password reset', 'You can now log in with your new password.', [
        { text: 'Log in', onPress: () => router.replace('/(auth)/login') },
      ]);
    } catch (error: any) {
      Alert.alert('Reset failed', error.response?.data?.error || 'Please request a new reset link.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Choose a new password</Text>
        <Text style={styles.description}>Your new password must be at least 8 characters long.</Text>
        <Text style={styles.label}>New Password</Text>
        <TextInput style={styles.input} secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} placeholder="Enter new password" placeholderTextColor={THEME.textMuted} />
        <Text style={styles.label}>Confirm Password</Text>
        <TextInput style={styles.input} secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Enter it again" placeholderTextColor={THEME.textMuted} />
        <TouchableOpacity style={styles.button} onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Reset password</Text>}
        </TouchableOpacity>
        {!resetToken && <Text style={styles.error}>This link is invalid. Please request a new reset link.</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background, justifyContent: 'center', padding: 20 },
  card: { backgroundColor: THEME.card, borderRadius: 16, borderWidth: 1, borderColor: THEME.border, padding: 24 },
  title: { color: THEME.text, fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 10 },
  description: { color: THEME.textMuted, fontSize: 15, textAlign: 'center', marginBottom: 24 },
  label: { fontSize: 12, color: THEME.textMuted, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase' },
  input: { backgroundColor: THEME.background, borderColor: THEME.border, borderWidth: 1, borderRadius: 8, color: THEME.text, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, marginBottom: 16 },
  button: { backgroundColor: THEME.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  error: { color: '#ef4444', textAlign: 'center', marginTop: 16 },
});
