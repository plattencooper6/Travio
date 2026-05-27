import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthInput } from '../components/AuthInput';
import { MascotSlot } from '../components/MascotSlot';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

export default function SignUpScreen() {
  const { signup } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    setLoading(true);

    try {
      const result = await signup({ name, email });
      router.replace({ pathname: '/confirm-email', params: { email: result.email, name: result.name } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not send your code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer title="Create profile" subtitle="Start with your name and a secure email code. Your saves follow you.">
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.promiseCard}>
        <MascotSlot context="account-success" />
        <View style={styles.promiseIcon}>
          <Ionicons name="sparkles-outline" size={24} color={colours.coral} />
        </View>
        <View style={styles.promiseText}>
          <Text style={styles.promiseTitle}>A smoother first swipe.</Text>
          <Text style={styles.promiseCopy}>Your profile saves travel style, liked places, and itineraries so recommendations improve over time.</Text>
        </View>
      </View>
      <View style={styles.formCard}>
        <AuthInput label="Name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="Your name" />
        <AuthInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" />
        <PrimaryButton
          title="Send email token"
          onPress={submit}
          loading={loading}
          icon={<Ionicons name="arrow-forward" size={18} color={colours.white} />}
        />
      </View>
      <Pressable onPress={() => router.push('/login')} style={styles.linkButton}>
        <Text style={styles.muted}>Already have a profile? <Text style={styles.link}>Sign in</Text></Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  promiseCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    flexDirection: 'row',
    gap: spacing.md,
    ...softShadow,
  },
  promiseIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colours.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promiseText: {
    flex: 1,
    gap: spacing.xs,
  },
  promiseTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  promiseCopy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  formCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  error: {
    color: colours.coral,
    backgroundColor: '#FFF3F1',
    borderRadius: 12,
    padding: spacing.md,
    fontWeight: '800',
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
