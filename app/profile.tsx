import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { InterestSelector } from '../components/InterestSelector';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { resetPreferencesWithInterests, travelInterests } from '../lib/userPreferences';
import { colours, radius, spacing, typography } from '../styles/theme';

const privacyOptions = ['Only me', 'Friends', 'Friends and family'];

export default function ProfileScreen() {
  const { user, updateUser, logout } = useAuth();
  const {
    preferences,
    updatePreferences,
    resetRecommendations,
    clearSavedPlaces,
    savedAttractions,
  } = useAppData();
  const [interests, setInterests] = useState(preferences.favouriteCategories);
  const [privacy, setPrivacy] = useState('Friends and family');

  if (!user) {
    return null;
  }

  const saveInterests = async () => {
    const nextPreferences = resetPreferencesWithInterests(interests, preferences);
    await updatePreferences(nextPreferences);
    await updateUser((current) => ({ ...current, preferences: nextPreferences }));
    Alert.alert('Preferences updated', 'Your Travio recommendations will adjust from now on.');
  };

  const clearSaved = async () => {
    await clearSavedPlaces();
    Alert.alert('Saved places cleared', 'Your saved trip list is now empty.');
  };

  const signOut = async () => {
    await logout();
    router.replace('/onboarding');
  };

  return (
    <ScreenContainer showTabs title="Profile" subtitle="Manage your Travio account and recommendation settings.">
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Ionicons name="person-outline" size={32} color={colours.ink} />
        </View>
        <View style={styles.profileBody}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
          <Text style={styles.status}>{user.isPremium ? 'Premium member' : 'Free member'}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Travel interests</Text>
        <InterestSelector options={travelInterests} selected={interests} onChange={setInterests} />
        <PrimaryButton title="Save Interests" variant="secondary" onPress={saveInterests} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Privacy settings</Text>
        <Text style={styles.copy}>Who can see my trips?</Text>
        {privacyOptions.map((option) => {
          const active = privacy === option;
          return (
            <Pressable key={option} onPress={() => setPrivacy(option)} style={[styles.privacyChip, active && styles.activePrivacyChip]}>
              <Text style={[styles.privacyText, active && styles.activePrivacyText]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>App settings</Text>
        <Text style={styles.copy}>Saved places: {savedAttractions.length}</Text>
        <PrimaryButton title="Reset Recommendations" variant="secondary" onPress={resetRecommendations} />
        <PrimaryButton title="Clear Saved Places" variant="secondary" onPress={clearSaved} />
        <PrimaryButton title="Log Out" variant="danger" onPress={signOut} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
  },
  avatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colours.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBody: {
    flex: 1,
    gap: 3,
    justifyContent: 'center',
  },
  name: {
    color: colours.ink,
    fontSize: 21,
    fontWeight: '900',
  },
  email: {
    color: colours.muted,
    fontWeight: '700',
  },
  status: {
    color: colours.blue,
    fontWeight: '900',
  },
  section: {
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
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
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.cream,
    padding: spacing.md,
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
});
