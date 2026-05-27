import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthInput } from '../components/AuthInput';
import { MascotSlot } from '../components/MascotSlot';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

const RESEND_COOLDOWN_SECONDS = 60;

export default function ConfirmEmailScreen() {
  const params = useLocalSearchParams<{ email?: string; name?: string }>();
  const { pendingOtp, authNotice, login, verifyOtp, resendOtp, clearPendingOtp } = useAuth();
  const initialEmail = params.email ?? pendingOtp?.email ?? '';
  const initialName = params.name ?? pendingOtp?.name ?? '';
  const [email] = useState(initialEmail);
  const [name] = useState(initialName);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const displayEmail = useMemo(() => email.trim() || pendingOtp?.email || 'your email', [email, pendingOtp?.email]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;

    const timer = setInterval(() => {
      setCooldown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldown]);

  const updateCode = (value: string) => {
    setCode(value.replace(/\s+/g, ''));
    setError('');
  };

  const submit = async () => {
    setError('');
    setLoading(true);

    try {
      await verifyOtp(code, email);
      router.replace('/destination');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not verify your code.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;

    setError('');
    setResending(true);

    try {
      if (pendingOtp) {
        await resendOtp();
      } else {
        await login({ name, email });
      }
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setCode('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not send a new code.');
    } finally {
      setResending(false);
    }
  };

  const useAnotherEmail = async () => {
    await clearPendingOtp();
    router.replace('/login');
  };

  const resendLabel = cooldown > 0 ? `Resend token in ${cooldown}s` : 'Resend token';

  return (
    <ScreenContainer title="Enter your token" subtitle={`Travio sent a sign-in token to ${displayEmail}.`}>
      {authNotice ? <Text style={styles.notice}>{authNotice}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.card}>
        <MascotSlot context="account-success" />
        <View style={styles.icon}>
          <Ionicons name="keypad-outline" size={28} color={colours.coral} />
        </View>
        <Text style={styles.title}>Check your inbox</Text>
        <Text style={styles.copy}>Paste the token from your Travio email. Tokens are single-use and expire for your security.</Text>
        <AuthInput
          label="Email token"
          value={code}
          onChangeText={updateCode}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Paste token"
          style={styles.codeInput}
        />
        <PrimaryButton
          title="Verify token"
          onPress={submit}
          loading={loading}
          disabled={!code.trim()}
          icon={<Ionicons name="checkmark-circle-outline" size={18} color={colours.white} />}
        />
        <PrimaryButton
          title={resendLabel}
          variant="secondary"
          onPress={resend}
          loading={resending}
          disabled={cooldown > 0}
          icon={<Ionicons name="refresh-outline" size={18} color={colours.ink} />}
        />
      </View>

      <Pressable onPress={useAnotherEmail} style={styles.linkButton}>
        <Text style={styles.muted}>
          Wrong email? <Text style={styles.link}>Use another email</Text>
        </Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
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
    backgroundColor: colours.coralSoft,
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
  codeInput: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0,
  },
  notice: {
    color: colours.ink,
    backgroundColor: colours.creamDeep,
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
    color: colours.ink,
    fontWeight: '900',
  },
  muted: {
    color: colours.muted,
    fontWeight: '700',
  },
});
