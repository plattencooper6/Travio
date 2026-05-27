import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { MascotSlot } from '../components/MascotSlot';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, radius, spacing, typography } from '../styles/theme';

export default function IndexScreen() {
  const { user, isLoading, shouldShowPremiumIntro } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    router.replace(user ? (shouldShowPremiumIntro ? '/premium-intro' : '/destination') : '/login');
  }, [isLoading, shouldShowPremiumIntro, user]);

  return (
    <ScreenContainer scroll={false} contentStyle={styles.content}>
      <View style={styles.logo}>
        <MascotSlot context="loading-destination" />
        <Ionicons name="paper-plane-outline" size={34} color={colours.ink} />
      </View>
      <Text style={styles.name}>Travio</Text>
      <ActivityIndicator color={colours.ink} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 82,
    height: 82,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colours.line,
  },
  name: {
    ...typography.title,
    color: colours.ink,
    marginBottom: spacing.md,
  },
});
