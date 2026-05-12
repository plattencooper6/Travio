import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { InterestSelector } from '../components/InterestSelector';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { activityTypes, buildPreferencesFromProfile, travelInterests, tripTypes } from '../lib/userPreferences';
import { BudgetPreference, TravelPace } from '../types/preferences';
import { colours, radius, spacing, typography } from '../styles/theme';

const paceOptions: TravelPace[] = ['relaxed', 'normal', 'packed'];
const budgetOptions: BudgetPreference[] = ['free', 'cheap', 'moderate', 'premium'];

export default function ProfileSetupScreen() {
  const { user, updateUser, setAuthNotice } = useAuth();
  const { updatePreferences } = useAppData();
  const [selectedTripTypes, setSelectedTripTypes] = useState<string[]>([]);
  const [selectedActivities, setSelectedActivities] = useState<string[]>([]);
  const [pace, setPace] = useState<TravelPace>('normal');
  const [budget, setBudget] = useState<BudgetPreference>('moderate');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      setAuthNotice('Please sign in to continue.');
      router.replace('/login');
    }
  }, [setAuthNotice, user]);

  const submit = async () => {
    if (selectedTripTypes.length === 0 || selectedActivities.length === 0) {
      setError('Choose at least one trip type and one activity.');
      return;
    }

    const nextPreferences = buildPreferencesFromProfile({
      tripType: selectedTripTypes,
      activities: selectedActivities,
      pace,
      budget,
    });

    await updatePreferences(nextPreferences);
    await updateUser((current) => ({ ...current, preferences: nextPreferences }));
    router.replace('/destination');
  };

  return (
    <ScreenContainer title="Personalise Travio" subtitle="Your answers shape a recommendation feed that is useful without being pushy.">
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.section}>
        <Text style={styles.question}>What type of trip are you planning?</Text>
        <InterestSelector options={tripTypes} selected={selectedTripTypes} onChange={setSelectedTripTypes} />
      </View>
      <View style={styles.section}>
        <Text style={styles.question}>What do you usually like doing when travelling?</Text>
        <InterestSelector
          options={[...activityTypes, ...travelInterests.filter((item) => !activityTypes.includes(item))]}
          selected={selectedActivities}
          onChange={setSelectedActivities}
        />
      </View>
      <Segmented label="What is your travel pace?" options={paceOptions} value={pace} onChange={setPace} />
      <Segmented label="What is your budget style?" options={budgetOptions} value={budget} onChange={setBudget} />
      <PrimaryButton title="Finish Setup" onPress={submit} />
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
    <View style={styles.section}>
      <Text style={styles.question}>{label}</Text>
      <View style={styles.segmentWrap}>
        {options.map((option) => {
          const active = value === option;
          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              style={[styles.segment, active && styles.activeSegment]}
            >
              <Text style={[styles.segmentText, active && styles.activeSegmentText]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  question: {
    ...typography.h2,
    color: colours.ink,
  },
  error: {
    color: colours.coral,
    backgroundColor: '#FFF3F1',
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '800',
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.white,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  activeSegment: {
    backgroundColor: colours.ink,
  },
  segmentText: {
    color: colours.muted,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  activeSegmentText: {
    color: colours.white,
  },
});
