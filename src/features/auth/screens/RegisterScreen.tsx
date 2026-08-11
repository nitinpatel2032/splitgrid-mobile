import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../../services/api';

import { createStyles } from './register.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function RegisterScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ email?: string }>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(() =>
    typeof params.email === 'string' ? params.email.trim().toLowerCase() : ''
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [acceptedLegal, setAcceptedLegal] = useState(false);

  const router = useRouter();
  const normalizedEmail = email.trim().toLowerCase();
  const canSubmit = name.trim().length > 0
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    && /^[a-z0-9_]{3,24}$/.test(username.trim().toLowerCase())
    && password.length >= 8
    && !loading;

  const handleRegister = async () => {
    if (!acceptedLegal) { Alert.alert('Agreement required', 'Please accept the Terms & Conditions and Privacy Policy.'); return; }
    if (!name.trim() || !username.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(username.trim().toLowerCase())) {
      Alert.alert('Error', 'Username must be 3-24 letters, numbers, or underscores.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/register', {
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: normalizedEmail,
        password,
        phone: phone.trim() || undefined,
        acceptTerms: true,
      });
      Alert.alert('Registration Successful', 'Verification code sent to your email.');
      router.push({ pathname: '/(auth)/verify-email', params: { email: normalizedEmail } });
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.message || 'Registration failed';
      Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.headerContainer}>
        <Text style={styles.logoText}>Split<Text style={{ color: theme.accent }}>Grid</Text></Text>
        <Text style={styles.subtext}>Create your Account</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="John Doe"
          placeholderTextColor={theme.textMuted}
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Email Address *</Text>
        <TextInput
          style={styles.input}
          placeholder="john@example.com"
          placeholderTextColor={theme.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <Text style={styles.label}>Username *</Text>
        <TextInput
          style={styles.input}
          placeholder="john_doe"
          placeholderTextColor={theme.textMuted}
          autoCapitalize="none"
          value={username}
          onChangeText={(value) => setUsername(value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
          maxLength={24}
        />

        <Text style={styles.label}>Password *</Text>
        <TextInput
          style={styles.input}
          placeholder="Min 8 characters"
          placeholderTextColor={theme.textMuted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <Text style={styles.label}>Phone Number (Optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. +91 9876543210"
          placeholderTextColor={theme.textMuted}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />

        <View style={styles.legalRow}>
          <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: acceptedLegal }} style={[styles.legalCheckbox, acceptedLegal && styles.legalCheckboxChecked]} onPress={() => setAcceptedLegal((value) => !value)}>
            {acceptedLegal ? <Text style={styles.legalCheck}>✓</Text> : null}
          </TouchableOpacity>
          <Text style={styles.legalText}>I agree to the <Text style={styles.legalLink} onPress={() => router.push('/terms')}>Terms & Conditions</Text> and <Text style={styles.legalLink} onPress={() => router.push('/privacy-policy')}>Privacy Policy</Text>.</Text>
        </View>
        <TouchableOpacity style={[styles.button, !canSubmit && styles.buttonDisabled]} onPress={handleRegister} disabled={!canSubmit}>
          {loading ? (
            <ActivityIndicator color={theme.white} />
          ) : (
            <Text style={styles.buttonText}>Register</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={{ color: theme.textMuted }}>Already have an account? </Text>
        <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
          <Text style={styles.linkText}>Log In</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
