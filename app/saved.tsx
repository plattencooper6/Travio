import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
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
    <ScreenContainer showTabs title="Saved Places" subtitle="Your map updates automatically when you swipe right.">
      {savedAttractions.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="heart-outline" size={38} color={colours.blue} />
          </View>
          <Text style={styles.emptyTitle}>No places saved yet.</Text>
          <Text style={styles.emptyCopy}>Swipe right on attractions in Discover and Travio will add them here.</Text>
          <PrimaryButton title="Go to Discover" onPress={() => router.push('/feed')} icon={<Ionicons name="compass-outline" size={18} color={colours.white} />} />
        </View>
      ) : (
        <>
          <View style={styles.summaryCard}>
            <View>
              <Text style={styles.summaryLabel}>Saved Places</Text>
              <Text style={styles.summaryValue}>{savedAttractions.length} saved places</Text>
            </View>
            {!user?.isPremium ? (
              <View style={styles.limitWrap}>
                <Text style={styles.limitText}>{Math.min(itineraries.length, 1)}/1 free travel plan</Text>
                <Text style={styles.limitSubtext}>Unlimited saved places on your map.</Text>
                <View style={styles.limitTrack}>
                  <View style={[styles.limitFill, { width: itineraries.length ? '100%' : '12%' }]} />
                </View>
              </View>
            ) : (
              <View style={styles.premiumPill}>
                <Ionicons name="diamond" size={14} color={colours.blue} />
                <Text style={styles.premiumText}>Unlimited</Text>
              </View>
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
          <SavedPlaceList places={sortedPlaces} onRemove={removeSavedPlace} />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.ink,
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
    backgroundColor: colours.blueSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  premiumText: {
    color: colours.blue,
    fontWeight: '900',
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
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xl,
    gap: spacing.md,
    ...softShadow,
  },
  emptyIcon: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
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
