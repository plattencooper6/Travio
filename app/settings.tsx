import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';
import { BudgetPreference, TravelPace } from '../types/preferences';

const privacyOptions = ['Only me', 'Friends', 'Friends and family'];
const paceOptions: TravelPace[] = ['relaxed', 'normal', 'packed'];
const budgetOptions: BudgetPreference[] = ['free', 'cheap', 'moderate', 'premium'];

export default function SettingsScreen() {
  const { user, logout, updateUser } = useAuth();
  const { preferences, updatePreferences, resetRecommendations, selectedDestination, savedAttractions, itineraries } = useAppData();
  const [privacy, setPrivacy] = useState('Friends and family');

  if (!user) return null;

  const setPremium = async (enabled: boolean) => {
    await updateUser((current) => ({ ...current, isPremium: enabled }));
  };

  const updatePace = async (preferredTravelPace: TravelPace) => {
    await updatePreferences({ ...preferences, preferredTravelPace });
  };

  const updateBudget = async (budgetPreference: BudgetPreference) => {
    await updatePreferences({ ...preferences, budgetPreference });
  };

  const confirmResetRecommendations = () => {
    Alert.alert('Reset recommendations?', 'Travio will keep your profile choices but clear learned swipe history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetRecommendations },
    ]);
  };

  const signOut = () => {
    Alert.alert('Log out?', 'You can sign back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/login');
        },
      },
    ]);
  };

  return (
    <ScreenContainer showTabs title="Settings" subtitle="Account, preferences, Premium demo controls and privacy.">
      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Account</Text>
        <View style={styles.accountRow}>
          <View style={styles.avatar}>
            <Ionicons name="person-outline" size={25} color={colours.ink} />
          </View>
          <View style={styles.accountBody}>
            <Text style={styles.accountName}>{user.name}</Text>
            <Text style={styles.copy}>{user.email}</Text>
            <Text style={styles.status}>{user.emailConfirmed === false ? 'Email not confirmed' : 'Email confirmed'}</Text>
          </View>
        </View>
        <PrimaryButton title="Edit Profile" variant="secondary" onPress={() => router.push('/profile')} />
        {user.emailConfirmed === false ? (
          <PrimaryButton title="Confirm Email" onPress={() => router.push('/confirm-email')} />
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Preferences</Text>
        <Text style={styles.sectionTitle}>Trip style</Text>
        <Segmented label="Pace" options={paceOptions} value={preferences.preferredTravelPace} onChange={updatePace} />
        <Segmented label="Budget" options={budgetOptions} value={preferences.budgetPreference} onChange={updateBudget} />
        <PrimaryButton title="Reset Recommendations" variant="secondary" onPress={confirmResetRecommendations} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Premium</Text>
        <Text style={styles.sectionTitle}>{user.isPremium ? 'Premium demo active' : 'Free demo active'}</Text>
        <Text style={styles.copy}>
          {user.isPremium
            ? 'Unlimited itinerary generation is enabled for this account.'
            : 'Free accounts can generate one itinerary before Premium is required.'}
        </Text>
        <View style={styles.buttonStack}>
          <PrimaryButton title="Activate Premium" onPress={() => setPremium(true)} disabled={user.isPremium} />
          <PrimaryButton title="Deactivate Premium" variant="secondary" onPress={() => setPremium(false)} disabled={!user.isPremium} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Privacy</Text>
        <Text style={styles.sectionTitle}>Trip visibility</Text>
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
        <Text style={styles.sectionEyebrow}>Travel data</Text>
        <Text style={styles.sectionTitle}>Quick access</Text>
        <SettingsRow
          icon="search-outline"
          title="Destination search"
          copy={selectedDestination ? `Current: ${selectedDestination}` : 'Choose a destination'}
          onPress={() => router.push('/destination')}
        />
        <SettingsRow
          icon="heart-outline"
          title="Saved Places"
          copy={`${savedAttractions.length} saved places`}
          onPress={() => router.push('/saved')}
        />
        <SettingsRow
          icon="map-outline"
          title="Generated itineraries"
          copy={`${itineraries.length} plans saved`}
          onPress={() => router.push('/itinerary')}
        />
      </View>

      <PrimaryButton title="Log Out" variant="danger" onPress={signOut} icon={<Ionicons name="log-out-outline" size={18} color={colours.white} />} />
    </ScreenContainer>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmentBlock}>
      <Text style={styles.segmentLabel}>{label}</Text>
      <View style={styles.segmentWrap}>
        {options.map((option) => {
          const active = value === option;
          return (
            <Pressable key={option} onPress={() => onChange(option)} style={[styles.segment, active && styles.activeSegment]}>
              <Text style={[styles.segmentText, active && styles.activeSegmentText]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SettingsRow({
  icon,
  title,
  copy,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  copy: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={19} color={colours.blue} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowCopy}>{copy}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colours.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountBody: {
    flex: 1,
    gap: 2,
  },
  accountName: {
    color: colours.ink,
    fontSize: 19,
    fontWeight: '900',
  },
  copy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  status: {
    color: colours.green,
    fontWeight: '900',
  },
  buttonStack: {
    gap: spacing.sm,
  },
  segmentBlock: {
    gap: spacing.sm,
  },
  segmentLabel: {
    color: colours.ink,
    fontSize: 13,
    fontWeight: '900',
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.surface,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  activeSegment: {
    backgroundColor: colours.ink,
  },
  segmentText: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  activeSegmentText: {
    color: colours.white,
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
  row: {
    minHeight: 70,
    borderRadius: radius.lg,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    color: colours.ink,
    fontWeight: '900',
  },
  rowCopy: {
    color: colours.muted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
});
