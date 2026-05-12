import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { SavedPlaceList } from '../components/SavedPlaceList';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { Attraction } from '../types/attraction';
import { colours, radius, spacing, typography } from '../styles/theme';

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
  const { savedAttractions, removeSavedPlace } = useAppData();
  const [sortMode, setSortMode] = useState<SortMode>('rating');

  const sortedPlaces = useMemo(() => {
    return [...savedAttractions].sort((a, b) => {
      if (sortMode === 'area') return areaOf(a).localeCompare(areaOf(b));
      if (sortMode === 'category') return a.category.localeCompare(b.category);
      if (sortMode === 'estimated time') return minutesFromEstimate(a) - minutesFromEstimate(b);
      return b.rating - a.rating;
    });
  }, [savedAttractions, sortMode]);

  return (
    <ScreenContainer showTabs title="Saved places" subtitle="Your right-swiped trip list lives here.">
      {savedAttractions.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={44} color={colours.blue} />
          <Text style={styles.emptyTitle}>No places saved yet.</Text>
          <Text style={styles.emptyCopy}>Swipe right on attractions to build your trip.</Text>
          <PrimaryButton title="Go to Discover" onPress={() => router.push('/feed')} />
        </View>
      ) : (
        <>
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
          <SavedPlaceList places={sortedPlaces} onRemove={removeSavedPlace} />
          <PrimaryButton title="Create Itinerary" onPress={() => router.push('/itinerary')} />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sortRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sortChip: {
    borderRadius: radius.md,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  activeSortChip: {
    backgroundColor: colours.ink,
    borderColor: colours.ink,
  },
  sortText: {
    color: colours.muted,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  activeSortText: {
    color: colours.white,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 420,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xl,
    gap: spacing.md,
  },
  emptyTitle: {
    ...typography.h2,
    color: colours.ink,
    textAlign: 'center',
  },
  emptyCopy: {
    ...typography.body,
    color: colours.muted,
    textAlign: 'center',
  },
});
