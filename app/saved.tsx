import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '../components/EmptyState';
import { PrimaryButton } from '../components/PrimaryButton';
import { SavedPlaceList } from '../components/SavedPlaceList';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { Attraction } from '../types/attraction';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

type SortMode = 'area' | 'category' | 'rating' | 'estimated time';

const sortModes: SortMode[] = ['area', 'category', 'rating', 'estimated time'];

function areaOf(place: Attraction) {
  return place.address.split(',').slice(-1)[0]?.trim() ?? place.address;
}

function minutesFromEstimate(place: Attraction) {
  const match = place.estimatedTime.match(/(\d+(\.\d+)?)/);
  return match ? Number(match[1]) : 0;
}

export default function SavedScreen() {
  const { user } = useAuth();
  const { savedAttractions, itineraries, removeSavedPlace, clearSavedPlaces } = useAppData();
  const [sortMode, setSortMode] = useState<SortMode>('rating');

  const sortedPlaces = useMemo(() => {
    return [...savedAttractions].sort((a, b) => {
      if (sortMode === 'area') return areaOf(a).localeCompare(areaOf(b));
      if (sortMode === 'category') return a.category.localeCompare(b.category);
      if (sortMode === 'estimated time') return minutesFromEstimate(a) - minutesFromEstimate(b);
      return b.rating - a.rating;
    });
  }, [savedAttractions, sortMode]);

  const confirmClearSaved = () => {
    Alert.alert('Clear saved places?', 'This removes every saved place from this account.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearSavedPlaces },
    ]);
  };

  return (
    <ScreenContainer showTabs title="Saved" subtitle="Save places you actually care about, then shape them into a trip.">
      {savedAttractions.length === 0 ? (
        <EmptyState
          title="No places saved yet"
          copy="Find spots worth saving in Discover and they will land here with photos, map shortcuts, and trip context."
          icon="heart-outline"
          actionLabel="Find spots worth saving"
          onAction={() => router.push('/feed')}
          mascotContext="empty-saved"
        />
      ) : (
        <>
          <View style={styles.summaryCard}>
            <View>
              <Text style={styles.summaryLabel}>Saved Places</Text>
              <Text style={styles.summaryValue}>{savedAttractions.length} saved places</Text>
            </View>
            {!user?.isPremium ? (
              <View style={styles.limitWrap}>
                <Text style={styles.limitText}>{Math.min(itineraries.length, 1)}/1 free trip plan</Text>
                <Text style={styles.limitSubtext}>Saved places stay unlimited on your map.</Text>
                <View style={styles.limitTrack}>
                  <View style={[styles.limitFill, { width: itineraries.length ? '100%' : '12%' }]} />
                </View>
              </View>
            ) : (
              <View style={styles.premiumPill}>
                <Ionicons name="diamond" size={14} color={colours.coral} />
                <Text style={styles.premiumText}>Unlimited</Text>
              </View>
            )}
          </View>
          <View style={styles.itineraryPanel}>
            <View style={styles.itineraryPanelHeader}>
              <View>
                <Text style={styles.sectionEyebrow}>Organise</Text>
                <Text style={styles.sectionTitle}>Trips from your saves</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => router.push('/plans')} style={styles.iconButton}>
                <Ionicons name="calendar-outline" size={18} color={colours.ink} />
              </Pressable>
            </View>
            {itineraries.length ? (
              <View style={styles.tripChips}>
                {itineraries.slice(0, 4).map((itinerary) => (
                  <Pressable key={itinerary.id} onPress={() => router.push('/plans')} style={styles.tripChip}>
                    <Ionicons name="sparkles-outline" size={14} color={colours.tealDark} />
                    <Text style={styles.tripChipText} numberOfLines={1}>
                      {itinerary.destination} · {itinerary.days.length} day{itinerary.days.length === 1 ? '' : 's'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text style={styles.itineraryCopy}>Your next day out starts here. Generate a trip when you are ready.</Text>
            )}
          </View>
          <View style={styles.sortRow}>
            {sortModes.map((mode) => {
              const active = sortMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setSortMode(mode)}
                  style={[styles.sortChip, active && styles.activeSortChip]}
                >
                  <Text style={[styles.sortText, active && styles.activeSortText]}>{mode}</Text>
                </Pressable>
              );
            })}
          </View>
          <PrimaryButton title="Clear Saved Places" variant="secondary" onPress={confirmClearSaved} />
          <SavedPlaceList places={sortedPlaces} onRemove={removeSavedPlace} onOpenMap={() => router.push('/map')} />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.charcoal,
    padding: spacing.xl,
    gap: spacing.md,
    ...softShadow,
  },
  summaryLabel: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  summaryValue: {
    ...typography.h1,
    color: colours.white,
    marginTop: 3,
  },
  limitWrap: {
    gap: spacing.xs,
  },
  limitText: {
    color: 'rgba(255,255,255,0.82)',
    fontWeight: '900',
  },
  limitSubtext: {
    color: 'rgba(255,255,255,0.68)',
    fontWeight: '700',
    fontSize: 12,
  },
  limitTrack: {
    height: 8,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  limitFill: {
    height: '100%',
    width: '100%',
    borderRadius: radius.pill,
    backgroundColor: colours.green,
  },
  premiumPill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    backgroundColor: colours.coralSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  premiumText: {
    color: colours.coralDark,
    fontWeight: '900',
  },
  itineraryPanel: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  itineraryPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sectionEyebrow: {
    color: colours.coralDark,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  sectionTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colours.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripChips: {
    gap: spacing.sm,
  },
  tripChip: {
    minHeight: 42,
    borderRadius: radius.pill,
    backgroundColor: colours.tealSoft,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  tripChipText: {
    flex: 1,
    color: colours.tealDark,
    fontWeight: '900',
  },
  itineraryCopy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  sortRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sortChip: {
    borderRadius: radius.pill,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  activeSortChip: {
    backgroundColor: colours.coral,
    borderColor: colours.coral,
  },
  sortText: {
    color: colours.muted,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  activeSortText: {
    color: colours.white,
  },
});
