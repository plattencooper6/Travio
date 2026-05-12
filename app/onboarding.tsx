import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { colours, radius, spacing, typography } from '../styles/theme';

export default function OnboardingScreen() {
  return (
    <ScreenContainer scroll={false} contentStyle={styles.content}>
      <View style={styles.logoRow}>
        <View style={styles.logo}>
          <Ionicons name="navigate-outline" size={32} color={colours.ink} />
        </View>
        <Text style={styles.brand}>Travio</Text>
      </View>
      <View style={styles.hero}>
        <Text style={styles.title}>Swipe your way to the perfect trip.</Text>
        <Text style={styles.copy}>
          Travio helps you discover attractions, save the places you like, and turn them into a simple travel itinerary.
        </Text>
      </View>
      <View style={styles.actions}>
        <PrimaryButton title="Create Account" onPress={() => router.push('/signup')} />
        <PrimaryButton title="Log In" variant="secondary" onPress={() => router.push('/login')} />
      </View>
      <Text style={styles.authMessage}>Create an account to start planning your trip.</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: 'center',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 62,
    height: 62,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: colours.ink,
    fontSize: 30,
    fontWeight: '900',
  },
  hero: {
    gap: spacing.md,
  },
  title: {
    ...typography.title,
    color: colours.ink,
  },
  copy: {
    ...typography.body,
    color: colours.muted,
  },
  actions: {
    gap: spacing.md,
  },
  authMessage: {
    color: colours.muted,
    fontWeight: '700',
    textAlign: 'center',
  },
});
