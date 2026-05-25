import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthInput } from '../components/AuthInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

export default function LoginScreen() {
  const { login, authNotice, setAuthNotice } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    setAuthNotice(null);
    setLoading(true);

    try {
      const result = await login({ name, email });
      router.replace({ pathname: '/confirm-email', params: { email: result.email, name: result.name } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not send your code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer title="Welcome to Travio" subtitle="Enter your name and email. We will send a 6-digit code to sign you in.">
      {authNotice ? <Text style={styles.notice}>{authNotice}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.heroCard}>
        <View style={styles.heroIcon}>
          <Ionicons name="mail-unread-outline" size={25} color={colours.ink} />
        </View>
        <View style={styles.heroBody}>
          <Text style={styles.heroTitle}>No password needed.</Text>
          <Text style={styles.heroCopy}>Travio sends a private code to your email, then keeps your session on this device.</Text>
        </View>
      </View>
      <View style={styles.formCard}>
        <AuthInput label="Name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="Your name" />
        <AuthInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" />
        <PrimaryButton
          title="Send 6-Digit Code"
          onPress={submit}
          loading={loading}
          icon={<Ionicons name="send-outline" size={18} color={colours.white} />}
        />
      </View>
      <Pressable onPress={() => router.push('/signup')} style={styles.linkButton}>
        <Text style={styles.muted}>New to Travio? <Text style={styles.link}>Create your profile</Text></Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    flexDirection: 'row',
    gap: spacing.md,
    ...softShadow,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colours.creamDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBody: {
    flex: 1,
    gap: spacing.xs,
  },
  heroTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  heroCopy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  formCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  notice: {
    color: colours.ink,
    backgroundColor: colours.creamDeep,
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
    color: colours.ink,
    fontWeight: '900',
  },
  muted: {
    color: colours.muted,
    fontWeight: '700',
  },
});
