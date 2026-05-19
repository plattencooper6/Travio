import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthInput } from '../components/AuthInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

export default function ConfirmEmailScreen() {
  const { user, authNotice, confirmEmail, resendConfirmation, logout } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    setLoading(true);

    try {
      await confirmEmail(code);
      router.replace('/profile-setup');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not confirm your email.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError('');
    try {
      await resendConfirmation();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not resend confirmation.');
    }
  };

  const useAnotherEmail = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <ScreenContainer title="Confirm email" subtitle={`Enter the code for ${user?.email ?? 'your account'}.`}>
      {authNotice ? <Text style={styles.notice}>{authNotice}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.card}>
        <View style={styles.icon}>
          <Ionicons name="mail-open-outline" size={28} color={colours.blue} />
        </View>
        <Text style={styles.title}>Check your inbox</Text>
        <Text style={styles.copy}>
          For this school demo, Travio shows the confirmation code here instead of sending a real email.
        </Text>
        <AuthInput
          label="Confirmation code"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          placeholder="6-digit code"
        />
        <PrimaryButton
          title="Confirm Email"
          onPress={submit}
          loading={loading}
          disabled={code.trim().length < 6}
          icon={<Ionicons name="checkmark-circle-outline" size={18} color={colours.white} />}
        />
      </View>

      <Pressable onPress={resend} style={styles.linkButton}>
        <Text style={styles.link}>Resend demo code</Text>
      </Pressable>
      <Pressable onPress={useAnotherEmail} style={styles.linkButton}>
        <Text style={styles.muted}>
          Wrong account? <Text style={styles.link}>Log in with another email</Text>
        </Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  icon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h2,
    color: colours.ink,
  },
  copy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  notice: {
    color: colours.blue,
    backgroundColor: colours.blueSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '900',
  },
  error: {
    color: colours.coral,
    backgroundColor: colours.coralSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '900',
  },
  linkButton: {
    minHeight: 42,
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
});
