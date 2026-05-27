import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DestinationSearch } from '../components/DestinationSearch';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { ScreenContainer } from '../components/ScreenContainer';
import { ScrollFeed } from '../components/ScrollFeed';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import {
  FEED_BATCH_SIZE,
  getAttractionsForDestination,
  getFriendTravelRecommendations,
  getInstantAttractionsForDestination,
} from '../lib/api';
import { rankAttractions } from '../lib/recommendationAlgorithm';
import { Attraction } from '../types/attraction';
import { FriendTravel } from '../types/friendTravel';
import { colours, spacing } from '../styles/theme';

export default function FeedScreen() {
  const { user } = useAuth();
  const {
    selectedDestination,
    setDestination,
    preferences,
    savedAttractions,
    addSavedAttraction,
    recordInteraction,
  } = useAppData();
  const [attractions, setAttractions] = useState<Attraction[]>(() =>
    selectedDestination ? getInstantAttractionsForDestination(selectedDestination) : []
  );
  const [friends, setFriends] = useState<FriendTravel[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const loadingMoreRef = useRef(false);

  const preferenceCategories = useMemo(
    () => [...preferences.favouriteCategories, ...preferences.preferredActivityTypes],
    [preferences.favouriteCategories, preferences.preferredActivityTypes]
  );

  const mergeUniqueAttractions = useCallback((current: Attraction[], nextBatch: Attraction[]) => {
    const incomingById = new Map(nextBatch.map((item) => [item.id, item]));
    const seen = new Set(current.map((item) => item.id));
    const updated = current.map((item) => {
      const incoming = incomingById.get(item.id);
      return incoming ? { ...item, ...incoming } : item;
    });
    const additions = nextBatch.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
    return additions.length ? [...updated, ...additions] : updated;
  }, []);

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!selectedDestination) return;
      const instantPlaces = getInstantAttractionsForDestination(
        selectedDestination,
        0,
        FEED_BATCH_SIZE,
        preferenceCategories
      );
      setAttractions(instantPlaces);
      setLoading(instantPlaces.length === 0);
      setLoadingMore(false);
      loadingMoreRef.current = false;
      setError('');
      try {
        const [places, friendData] = await Promise.all([
          getAttractionsForDestination(selectedDestination, 0, FEED_BATCH_SIZE, preferenceCategories),
          user?.isPremium ? getFriendTravelRecommendations() : Promise.resolve([]),
        ]);
        if (!mounted) return;
        setAttractions(places.length ? places : instantPlaces);
        setFriends(friendData);
      } catch {
        if (mounted) setError('Failed to load places.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, [preferenceCategories, selectedDestination, user?.isPremium]);

  const loadMorePlaces = useCallback(async () => {
    if (!selectedDestination || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setError('');

    try {
      const batch = await getAttractionsForDestination(
        selectedDestination,
        attractions.length,
        FEED_BATCH_SIZE,
        preferenceCategories
      );
      setAttractions((current) => mergeUniqueAttractions(current, batch));
    } catch {
      // Keep the current feed stable if an extra batch fails.
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [attractions.length, mergeUniqueAttractions, preferenceCategories, selectedDestination]);

  const rankedAttractions = useMemo(() => {
    return rankAttractions({
      attractions,
      preferences,
      savedAttractions,
      friends,
    });
  }, [attractions, friends, preferences, savedAttractions]);

  const selectDestination = async (destination: string) => {
    await setDestination(destination);
    router.replace('/feed');
  };

  const likePlace = async (attraction: Attraction) => {
    await addSavedAttraction(attraction);
    return true;
  };

  const passPlace = async (attraction: Attraction) => {
    await recordInteraction(attraction, 'skipped');
  };

  if (!selectedDestination) {
    return (
      <ScreenContainer showTabs title="Discover" subtitle="Find spots worth saving, then turn them into a plan.">
        <DestinationSearch onSelect={selectDestination} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer showTabs scroll={false} contentStyle={styles.screen}>
      {loading ? (
        <LoadingState
          fullBleed
          title={`Finding places for ${selectedDestination}`}
          copy="Loading photo-first travel ideas that match your vibe."
          mascotContext="loading-destination"
        />
      ) : error ? (
        <View style={styles.state}>
          <EmptyState
            title="Could not load Discover"
            copy={error}
            icon="warning-outline"
            actionLabel="Choose another destination"
            onAction={() => router.push('/destination')}
            mascotContext="error-state"
          />
        </View>
      ) : (
        <ScrollFeed
          attractions={rankedAttractions}
          destination={selectedDestination}
          onSave={likePlace}
          onSkip={passPlace}
          onView={(attraction) => recordInteraction(attraction, 'viewed')}
          onLoadMore={loadMorePlaces}
          isLoadingMore={loadingMore}
          onChangeDestination={() => router.push('/destination')}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: 0,
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: colours.charcoal,
    width: '100%',
    maxWidth: '100%',
  },
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.cream,
    paddingHorizontal: spacing.lg,
    paddingBottom: 116,
  },
});
