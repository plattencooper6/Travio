import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthInput } from '../components/AuthInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, spacing } from '../styles/theme';

export default function LoginScreen() {
  const { login, authNotice, setAuthNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    setAuthNotice(null);
    setLoading(true);
    try {
      await login({ email, password });
      router.replace('/destination');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer title="Welcome back" subtitle="Log in to continue planning with Travio.">
      {authNotice ? <Text style={styles.notice}>{authNotice}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.form}>
        <AuthInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" />
        <AuthInput label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Password" />
        <PrimaryButton title="Log In" onPress={submit} loading={loading} />
      </View>
      <Pressable onPress={() => router.push('/forgot-password')} style={styles.linkButton}>
        <Text style={styles.link}>Forgot password?</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/signup')} style={styles.linkButton}>
        <Text style={styles.muted}>New here? <Text style={styles.link}>Create an account</Text></Text>
      </Pressable>
      <Text style={styles.demo}>Demo login: demo@travio.app / Password123</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md,
  },
  notice: {
    color: colours.blue,
    backgroundColor: colours.blueSoft,
    borderRadius: 12,
    padding: spacing.md,
    fontWeight: '800',
  },
  error: {
    color: colours.coral,
    backgroundColor: '#FFF3F1',
    borderRadius: 12,
    padding: spacing.md,
    fontWeight: '800',
  },
  linkButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: {
    color: colours.blue,
    fontWeight: '900',
  },
  muted: {
    color: colours.muted,
    fontWeight: '700',
  },
  demo: {
    color: colours.muted,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
  },
});
