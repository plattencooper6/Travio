import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '../components/EmptyState';
import { ItineraryDayCard } from '../components/ItineraryDayCard';
import { LoadingState } from '../components/LoadingState';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { generateItinerary, itineraryToHtml } from '../lib/itineraryGenerator';
import { Itinerary } from '../types/itinerary';
import { TravelPace } from '../types/preferences';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

const FREE_ITINERARY_LIMIT = 1;
const paceCapacity: Record<TravelPace, number> = {
  relaxed: 2,
  normal: 3,
  packed: 4,
};

export default function PlansScreen() {
  const { user } = useAuth();
  const { savedAttractions, selectedDestination, itineraries, addItinerary, preferences, isLoading } = useAppData();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isPremium = Boolean(user?.isPremium);
  const freeLimitReached = !isPremium && itineraries.length >= FREE_ITINERARY_LIMIT;
  const destination = selectedDestination || 'your trip';
  const selectedPlan = useMemo(
    () => itineraries.find((plan) => plan.id === selectedPlanId) ?? itineraries[0] ?? null,
    [itineraries, selectedPlanId]
  );

  const generatePlan = async () => {
    setError('');
    setSuccess('');

    if (!savedAttractions.length) {
      setError('Save a few places before generating a trip plan.');
      return;
    }

    if (freeLimitReached) {
      setError('Premium unlocks unlimited trip plans for this account.');
      return;
    }

    setGenerating(true);
    try {
      const stopsPerDay = paceCapacity[preferences.preferredTravelPace];
      const numberOfDays = Math.max(1, Math.ceil(savedAttractions.length / stopsPerDay));
      const itinerary = generateItinerary(destination, savedAttractions, {
        numberOfDays,
        startTime: '09:00',
        travelPace: preferences.preferredTravelPace,
      });

      await addItinerary(itinerary);
      setSelectedPlanId(itinerary.id);
      setSuccess(`${itinerary.days.length} day trip plan saved to your account.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not generate this trip plan. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const sharePlan = async (plan: Itinerary) => {
    setError('');
    setSuccess('');

    if (!isPremium) {
      setError('Travio Premium includes trip plan export and sharing.');
      return;
    }

    setSharing(true);
    try {
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        throw new Error('Sharing is not available on this device.');
      }

      const file = await Print.printToFileAsync({ html: itineraryToHtml(plan) });
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: 'Share Travio trip plan',
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not open sharing for this trip plan.');
    } finally {
      setSharing(false);
    }
  };

  if (isLoading) {
    return (
      <ScreenContainer showTabs title="Trips" subtitle="Build shareable itineraries from your saved places.">
        <LoadingState
          title="Loading trip plans"
          copy="Checking your saved places and route-ready itineraries."
          mascotContext="route-generation"
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer showTabs title="Trips" subtitle="Turn saved places into a clean day-by-day route.">
      {!savedAttractions.length ? (
        <EmptyState
          title="This trip is empty for now"
          copy="Save a few places from Discover, then Travio can group them into a day that actually makes sense."
          icon="calendar-outline"
          actionLabel="Start building your trip"
          onAction={() => router.push('/feed')}
          mascotContext="empty-trips"
        />
      ) : (
        <>
          <View style={styles.generatorCard}>
            <View style={styles.generatorHeader}>
              <View style={styles.generatorIcon}>
                <Ionicons name="sparkles-outline" size={22} color={colours.ink} />
              </View>
              <View style={styles.generatorBody}>
                <Text style={styles.generatorTitle}>Generate trip plan</Text>
                <Text style={styles.generatorCopy}>
                  {savedAttractions.length} saved places will be grouped by area, route order, activity type and time of day.
                </Text>
              </View>
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {success ? <Text style={styles.success}>{success}</Text> : null}
            <View style={styles.actions}>
              <PrimaryButton
                title={freeLimitReached ? 'Unlock more trips' : 'Generate trip plan'}
                onPress={freeLimitReached ? () => router.push('/premium') : generatePlan}
                loading={generating}
                variant={freeLimitReached ? 'locked' : 'primary'}
                icon={<Ionicons name={freeLimitReached ? 'diamond-outline' : 'map-outline'} size={18} color={colours.white} />}
              />
              {selectedPlan ? (
                <PrimaryButton
                  title={isPremium ? 'Share trip plan' : 'Export with Premium'}
                  variant="secondary"
                  onPress={() => (isPremium ? sharePlan(selectedPlan) : router.push('/premium'))}
                  loading={sharing}
                  icon={<Ionicons name={isPremium ? 'share-outline' : 'diamond-outline'} size={18} color={colours.ink} />}
                />
              ) : null}
              <PrimaryButton
                title="Open route map"
                variant="secondary"
                onPress={() => router.push('/map')}
                icon={<Ionicons name="navigate-outline" size={18} color={colours.ink} />}
              />
            </View>
          </View>

          {itineraries.length ? (
            <View style={styles.planPicker}>
              <Text style={styles.sectionTitle}>Saved plans</Text>
              {itineraries.slice(0, 6).map((plan) => {
                const selected = selectedPlan?.id === plan.id;
                return (
                  <Pressable
                    key={plan.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setSelectedPlanId(plan.id)}
                  style={[styles.planChip, selected && styles.activePlanChip]}
                >
                    <View style={styles.planChipIcon}>
                      <Ionicons name="document-text-outline" size={17} color={selected ? colours.white : colours.ink} />
                    </View>
                    <View style={styles.planChipBody}>
                      <Text style={[styles.planChipTitle, selected && styles.activePlanChipTitle]}>{plan.destination}</Text>
                      <Text style={[styles.planChipMeta, selected && styles.activePlanChipMeta]}>
                        {plan.days.length} day{plan.days.length === 1 ? '' : 's'} · {new Date(plan.createdAt).toLocaleDateString()}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {selectedPlan ? (
            <View style={styles.itineraryWrap}>
              <View style={styles.planHeader}>
                <View>
                  <Text style={styles.planHeaderTitle}>{selectedPlan.destination}</Text>
                  <Text style={styles.planMeta}>{selectedPlan.days.length} day trip plan · {selectedPlan.days.reduce((total, day) => total + day.items.length, 0)} stops</Text>
                </View>
                <View style={styles.planBadge}>
                  <Ionicons name="checkmark-circle" size={15} color={colours.green} />
                  <Text style={styles.planBadgeText}>Saved</Text>
                </View>
              </View>
              {selectedPlan.days.map((day) => (
                <ItineraryDayCard key={`${selectedPlan.id}-${day.dayNumber}`} day={day} />
              ))}
            </View>
          ) : (
            <View style={styles.stateCard}>
              <Ionicons name="calendar-outline" size={34} color={colours.ink} />
              <Text style={styles.stateTitle}>Ready when you are</Text>
              <Text style={styles.stateCopy}>Generate your first plan and it will stay saved to your account.</Text>
            </View>
          )}
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  generatorCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  generatorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  generatorIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colours.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generatorBody: {
    flex: 1,
    gap: spacing.xs,
  },
  generatorTitle: {
    color: colours.ink,
    fontSize: 19,
    fontWeight: '900',
  },
  generatorCopy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  actions: {
    gap: spacing.sm,
  },
  error: {
    color: colours.coral,
    backgroundColor: '#FFF3F1',
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '800',
  },
  success: {
    color: colours.green,
    backgroundColor: colours.greenSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '900',
  },
  stateCard: {
    minHeight: 260,
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    ...softShadow,
  },
  stateTitle: {
    ...typography.h2,
    color: colours.ink,
    textAlign: 'center',
  },
  stateCopy: {
    color: colours.muted,
    lineHeight: 20,
    textAlign: 'center',
    fontWeight: '700',
  },
  planPicker: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  planChip: {
    minHeight: 70,
    borderRadius: radius.lg,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  activePlanChip: {
    backgroundColor: colours.coral,
    borderColor: colours.coral,
  },
  planChipIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colours.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planChipBody: {
    flex: 1,
    gap: 2,
  },
  planChipTitle: {
    color: colours.ink,
    fontWeight: '900',
  },
  activePlanChipTitle: {
    color: colours.white,
  },
  planChipMeta: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  activePlanChipMeta: {
    color: 'rgba(255,255,255,0.72)',
  },
  itineraryWrap: {
    gap: spacing.md,
  },
  planHeader: {
    borderRadius: radius.xl,
    backgroundColor: colours.charcoal,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  planMeta: {
    color: 'rgba(255,255,255,0.72)',
    fontWeight: '800',
  },
  planHeaderTitle: {
    ...typography.h2,
    color: colours.white,
  },
  planBadge: {
    borderRadius: radius.pill,
    backgroundColor: colours.greenSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  planBadgeText: {
    color: colours.green,
    fontWeight: '900',
  },
});
