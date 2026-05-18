import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

const privacyOptions = ['Only me', 'Friends', 'Friends and family'];

export default function SettingsScreen() {
  const { resetRecommendations, clearSavedPlaces, savedAttractions } = useAppData();
  const [privacy, setPrivacy] = useState('Friends and family');

  const confirmResetRecommendations = () => {
    Alert.alert('Reset recommendations?', 'Travio will keep your onboarding choices but clear learned swipe history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetRecommendations },
    ]);
  };

  const clearSaved = () => {
    Alert.alert('Clear saved places?', 'This removes every saved place from your saved itinerary.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          await clearSavedPlaces();
          Alert.alert('Saved places cleared', 'Your saved itinerary is now empty.');
        },
      },
    ]);
  };

  return (
    <ScreenContainer showTabs title="Settings" subtitle="Privacy, saved data and recommendation controls.">
      <Pressable onPress={() => router.push('/profile')} style={styles.backRow}>
        <Ionicons name="chevron-back" size={18} color={colours.blue} />
        <Text style={styles.backText}>Back to Profile</Text>
      </Pressable>

      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Privacy</Text>
        <Text style={styles.sectionTitle}>Trip visibility</Text>
        <Text style={styles.copy}>Choose who can see future trip activity when social features are connected.</Text>
        {privacyOptions.map((option) => {
          const active = privacy === option;
          return (
            <Pressable key={option} onPress={() => setPrivacy(option)} style={[styles.privacyChip, active && styles.activePrivacyChip]}>
              <Ionicons name={active ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={active ? colours.blue : colours.muted} />
              <Text style={[styles.privacyText, active && styles.activePrivacyText]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Saved data</Text>
        <Text style={styles.sectionTitle}>Saved itinerary</Text>
        <View style={styles.dataRow}>
          <Ionicons name="heart-outline" size={18} color={colours.blue} />
          <Text style={styles.copy}>Saved places: {savedAttractions.length}</Text>
        </View>
        <PrimaryButton title="Clear Saved Places" variant="secondary" onPress={clearSaved} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Recommendations</Text>
        <Text style={styles.sectionTitle}>Discovery learning</Text>
        <Text style={styles.copy}>Travel preferences stay in onboarding for this MVP. You can reset swipe learning here.</Text>
        <PrimaryButton title="Reset Recommendations" variant="secondary" onPress={confirmResetRecommendations} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  backRow: {
    alignSelf: 'flex-start',
    minHeight: 40,
    borderRadius: radius.pill,
    backgroundColor: colours.blueSoft,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  backText: {
    color: colours.blue,
    fontWeight: '900',
  },
  section: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  sectionEyebrow: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  sectionTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  copy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  privacyChip: {
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.surface,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  activePrivacyChip: {
    borderColor: colours.blue,
    backgroundColor: colours.blueSoft,
  },
  privacyText: {
    color: colours.muted,
    fontWeight: '900',
  },
  activePrivacyText: {
    color: colours.blue,
  },
  dataRow: {
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
