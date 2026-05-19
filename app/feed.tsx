import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { DestinationSearch } from '../components/DestinationSearch';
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
import { colours, radius, spacing, typography } from '../styles/theme';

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
      <ScreenContainer showTabs title="Discover" subtitle="Choose a destination to start discovering places.">
        <DestinationSearch onSelect={selectDestination} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer showTabs scroll={false} contentStyle={styles.screen}>
      {loading ? (
        <View style={styles.state}>
          <ActivityIndicator color={colours.ink} />
          <Text style={styles.stateTitle}>Finding places for {selectedDestination}</Text>
          <Text style={styles.stateText}>Loading travel ideas, photos and recommendation signals.</Text>
          <View style={styles.loadingPreview}>
            <View style={styles.loadingBlock} />
            <View style={[styles.loadingBlock, styles.loadingBlockShort]} />
          </View>
        </View>
      ) : error ? (
        <View style={styles.state}>
          <Ionicons name="warning-outline" size={42} color={colours.coral} />
          <Text style={styles.stateText}>{error}</Text>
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
  },
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colours.white,
    paddingHorizontal: spacing.xl,
    paddingBottom: 116,
  },
  stateText: {
    color: colours.muted,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 20,
  },
  stateTitle: {
    ...typography.h2,
    color: colours.ink,
    textAlign: 'center',
  },
  loadingPreview: {
    width: '100%',
    maxWidth: 320,
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  loadingBlock: {
    height: 14,
    borderRadius: radius.pill,
    backgroundColor: colours.line,
  },
  loadingBlockShort: {
    width: '68%',
    alignSelf: 'center',
  },
});
