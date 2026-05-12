import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AuthInput } from '../components/AuthInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { requestPasswordReset } from '../lib/auth';
import { colours, spacing } from '../styles/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      setMessage(await requestPasswordReset(email));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not request reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer title="Reset password" subtitle="Enter your email and Travio will send reset instructions when auth is connected.">
      {message ? <Text style={styles.notice}>{message}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.form}>
        <AuthInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" />
        <PrimaryButton title="Send Reset Link" onPress={submit} loading={loading} />
        <PrimaryButton title="Back to Log In" variant="secondary" onPress={() => router.replace('/login')} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md,
  },
  notice: {
    color: colours.green,
    backgroundColor: '#ECFFF8',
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
});
