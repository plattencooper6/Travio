import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { DestinationSearch } from '../components/DestinationSearch';
import { ScreenContainer } from '../components/ScreenContainer';
import { ScrollFeed } from '../components/ScrollFeed';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import {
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
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!selectedDestination) return;
      const instantPlaces = getInstantAttractionsForDestination(selectedDestination);
      setAttractions(instantPlaces);
      setLoading(instantPlaces.length === 0);
      setError('');
      try {
        const [places, friendData] = await Promise.all([
          getAttractionsForDestination(selectedDestination),
          user?.isPremium ? getFriendTravelRecommendations() : Promise.resolve([]),
        ]);
        if (!mounted) return;
        setAttractions(places.length ? places : instantPlaces);
        setFriends(friendData);
        setDismissedIds([]);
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
  }, [selectedDestination, user?.isPremium]);

  const rankedAttractions = useMemo(() => {
    const dismissed = new Set(dismissedIds);
    const saved = new Set(savedAttractions.map((item) => item.id));
    const available = attractions.filter((item) => !saved.has(item.id) && !dismissed.has(item.id));
    return rankAttractions({
      attractions: available,
      preferences,
      savedAttractions,
      friends,
    });
  }, [attractions, dismissedIds, friends, preferences, savedAttractions]);

  const selectDestination = async (destination: string) => {
    await setDestination(destination);
    router.replace('/feed');
  };

  const dismissPlace = (attraction: Attraction) => {
    setDismissedIds((ids) => (ids.includes(attraction.id) ? ids : [...ids, attraction.id]));
  };

  const likePlace = async (attraction: Attraction) => {
    const alreadySaved = savedAttractions.some((item) => item.id === attraction.id);
    if (!alreadySaved && !user?.isPremium && savedAttractions.length >= 10) {
      Alert.alert('Premium feature locked', 'Free Travio accounts can save up to 10 places.');
      router.push('/premium');
      return false;
    }

    dismissPlace(attraction);
    await addSavedAttraction(attraction);
    return true;
  };

  const passPlace = async (attraction: Attraction) => {
    dismissPlace(attraction);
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
          <Text style={styles.stateText}>Finding relevant places...</Text>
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
  },
});
