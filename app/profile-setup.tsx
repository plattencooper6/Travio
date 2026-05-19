import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { InterestSelector } from '../components/InterestSelector';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { activityTypes, buildPreferencesFromProfile, travelInterests, tripTypes } from '../lib/userPreferences';
import { BudgetPreference, TravelPace } from '../types/preferences';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

const paceOptions: TravelPace[] = ['relaxed', 'normal', 'packed'];
const budgetOptions: BudgetPreference[] = ['free', 'cheap', 'moderate', 'premium'];
const totalSteps = 4;

export default function ProfileSetupScreen() {
  const { user, updateUser, setAuthNotice } = useAuth();
  const { updatePreferences } = useAppData();
  const [step, setStep] = useState(0);
  const [selectedTripTypes, setSelectedTripTypes] = useState<string[]>([]);
  const [selectedActivities, setSelectedActivities] = useState<string[]>([]);
  const [pace, setPace] = useState<TravelPace>('normal');
  const [budget, setBudget] = useState<BudgetPreference>('moderate');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      setAuthNotice('Please sign in to continue.');
      router.replace('/login');
      return;
    }

    if (user.emailConfirmed === false) {
      setAuthNotice('Confirm your email to finish setting up Travio.');
      router.replace('/confirm-email');
    }
  }, [setAuthNotice, user]);

  const isLastStep = step === totalSteps - 1;
  const progressLabel = `Step ${step + 1} of ${totalSteps}`;

  const canContinue = () => {
    if (step === 0) return selectedTripTypes.length > 0;
    if (step === 1) return selectedActivities.length > 0;
    return true;
  };

  const goBack = () => {
    setError('');
    setStep((current) => Math.max(current - 1, 0));
  };

  const goNext = async () => {
    setError('');

    if (!canContinue()) {
      setError('Pick at least one option to continue.');
      return;
    }

    if (isLastStep) {
      await submit();
      return;
    }

    setStep((current) => Math.min(current + 1, totalSteps - 1));
  };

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

  const updateTripTypes = (nextSelected: string[]) => {
    setSelectedTripTypes(nextSelected);
    setError('');
  };

  const updateActivities = (nextSelected: string[]) => {
    setSelectedActivities(nextSelected);
    setError('');
  };

  const renderStep = () => {
    if (step === 0) {
      return (
        <Animated.View entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(160)} style={styles.section}>
          <Text style={styles.kicker}>Travel mood</Text>
          <Text style={styles.question}>What type of trip are you planning?</Text>
          <InterestSelector options={tripTypes} selected={selectedTripTypes} onChange={updateTripTypes} />
        </Animated.View>
      );
    }

    if (step === 1) {
      return (
        <Animated.View entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(160)} style={styles.section}>
          <Text style={styles.kicker}>Your perfect day</Text>
          <Text style={styles.question}>What do you usually like doing when travelling?</Text>
          <InterestSelector
            options={[...activityTypes, ...travelInterests.filter((item) => !activityTypes.includes(item))]}
            selected={selectedActivities}
            onChange={updateActivities}
          />
        </Animated.View>
      );
    }

    if (step === 2) {
      return <Segmented label="What is your travel pace?" options={paceOptions} value={pace} onChange={setPace} />;
    }

    return <Segmented label="What is your budget style?" options={budgetOptions} value={budget} onChange={setBudget} />;
  };

  return (
    <ScreenContainer title="Personalise Travio" subtitle="Your answers shape a recommendation feed that feels hand-picked.">
      <View style={styles.progressHeader}>
        <View style={styles.progressTitleRow}>
          <Text style={styles.progressLabel}>{progressLabel}</Text>
          <Text style={styles.progressPercent}>{Math.round(((step + 1) / totalSteps) * 100)}%</Text>
        </View>
        <View style={styles.progressDots}>
          {Array.from({ length: totalSteps }).map((_, index) => (
            <View key={index} style={[styles.progressDot, index <= step && styles.activeProgressDot]} />
          ))}
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.questionCard}>{renderStep()}</View>
      <View style={styles.actions}>
        {step > 0 ? <PrimaryButton title="Back" variant="secondary" onPress={goBack} /> : null}
        <PrimaryButton title={isLastStep ? 'Finish Setup' : 'Continue'} onPress={goNext} />
      </View>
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
    <Animated.View entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(160)} style={styles.section}>
      <Text style={styles.kicker}>Trip rhythm</Text>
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
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  questionCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    ...softShadow,
  },
  section: {
    gap: spacing.md,
  },
  kicker: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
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
    minHeight: 50,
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
  progressHeader: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  progressTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  progressLabel: {
    ...typography.small,
    color: colours.muted,
    fontWeight: '900',
  },
  progressPercent: {
    color: colours.blue,
    fontWeight: '900',
  },
  progressDots: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  progressDot: {
    flex: 1,
    height: 6,
    borderRadius: radius.sm,
    backgroundColor: colours.line,
  },
  activeProgressDot: {
    backgroundColor: colours.blue,
  },
  actions: {
    gap: spacing.md,
  },
});
