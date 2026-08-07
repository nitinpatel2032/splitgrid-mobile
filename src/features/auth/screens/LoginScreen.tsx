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
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';
import { useAuthStore } from '../../../store/authStore';

import { createStyles } from './login.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function LoginScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  const router = useRouter();
  const loginStore = useAuthStore((state) => state.login);
  const canSubmit = identifier.trim().length > 0 && password.length > 0 && !loading;

  const handleLogin = async () => {
    if (!identifier.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/login', { identifier: identifier.trim().toLowerCase(), password });
      const { accessToken, refreshToken, user } = response.data.data;

      // Update Zustand Auth Store
      loginStore(user, accessToken, refreshToken);
      
      // Navigate to dashboard tab using Expo Router path
      router.replace('/(tabs)/dashboard');
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.message || 'Login failed';
      
      if (error.response?.data?.code === 'ACCOUNT_UNVERIFIED') {
        Alert.alert('Verification Required', 'Your email is not verified. Let\'s verify it.', [
          {
            text: 'OK',
            onPress: () => router.push({ pathname: '/(auth)/verify-email', params: { email: error.response?.data?.data?.email || identifier } }),
          },
        ]);
      } else {
        Alert.alert('Error', errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.headerContainer}>
        <Text style={styles.logoText}>Split<Text style={{ color: theme.accent }}>Grid</Text></Text>
        <Text style={styles.subtext}>Connect. Divide. Settle.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Welcome Back</Text>

        <Text style={styles.label}>Email or username</Text>
        <TextInput
          style={styles.input}
          placeholder="Email address or username"
          placeholderTextColor={theme.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
          value={identifier}
          onChangeText={setIdentifier}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your password"
          placeholderTextColor={theme.textMuted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity
          style={styles.forgotPassword}
          onPress={() => router.push('/(auth)/forgot-password')}
        >
          <Text style={styles.linkText}>Forgot password?</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, !canSubmit && styles.buttonDisabled]} onPress={handleLogin} disabled={!canSubmit}>
          {loading ? (
            <ActivityIndicator color={theme.white} />
          ) : (
            <Text style={styles.buttonText}>Log In</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={{ color: theme.textMuted }}>Don't have an account? </Text>
        <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
          <Text style={styles.linkText}>Register</Text>
        </TouchableOpacity>
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
