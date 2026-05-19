import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthInput } from '../components/AuthInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

export default function SignUpScreen() {
  const { signup } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [homeCity, setHomeCity] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    setLoading(true);
    try {
      await signup({ name, email, password, confirmPassword, homeCity });
      router.replace('/confirm-email');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer title="Create account" subtitle="Start with a few details, then personalise your travel feed.">
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.promiseCard}>
        <View style={styles.promiseIcon}>
          <Ionicons name="sparkles-outline" size={24} color={colours.blue} />
        </View>
        <View style={styles.promiseText}>
          <Text style={styles.promiseTitle}>A better feed from the first swipe.</Text>
          <Text style={styles.promiseCopy}>Your account saves travel style, liked places, and itineraries so recommendations improve over time.</Text>
        </View>
      </View>
      <View style={styles.formCard}>
        <AuthInput label="Full name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="Your name" />
        <AuthInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" />
        <AuthInput label="Home city (optional)" value={homeCity} onChangeText={setHomeCity} autoCapitalize="words" placeholder="Adelaide" />
        <AuthInput label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="At least 8 characters" />
        <AuthInput label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholder="Repeat password" />
        <PrimaryButton title="Continue" onPress={submit} loading={loading} icon={<Ionicons name="arrow-forward" size={18} color={colours.white} />} />
      </View>
      <Pressable onPress={() => router.push('/login')} style={styles.linkButton}>
        <Text style={styles.muted}>Already have an account? <Text style={styles.link}>Log in</Text></Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  promiseCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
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
    backgroundColor: colours.violetSoft,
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
    backgroundColor: colours.white,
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
    color: colours.blue,
    fontWeight: '900',
  },
  muted: {
    color: colours.muted,
    fontWeight: '700',
  },
});
