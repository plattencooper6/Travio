import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { DestinationSearch } from '../components/DestinationSearch';
import { ScreenContainer } from '../components/ScreenContainer';
import { SwipeFeed } from '../components/SwipeFeed';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { getAttractionsForDestination, getFriendTravelRecommendations } from '../lib/api';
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
  const [attractions, setAttractions] = useState<Attraction[]>([]);
  const [friends, setFriends] = useState<FriendTravel[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!selectedDestination) return;
      setLoading(true);
      setError('');
      try {
        const [places, friendData] = await Promise.all([
          getAttractionsForDestination(selectedDestination),
          user?.isPremium ? getFriendTravelRecommendations() : Promise.resolve([]),
        ]);
        if (!mounted) return;
        setAttractions(places);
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
    const available = attractions.filter((item) => !dismissed.has(item.id) && !saved.has(item.id));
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

  const savePlace = async (attraction: Attraction) => {
    const alreadySaved = savedAttractions.some((item) => item.id === attraction.id);
    if (!alreadySaved && !user?.isPremium && savedAttractions.length >= 10) {
      Alert.alert('Premium feature locked', 'Free Travio accounts can save up to 10 places.');
      router.push('/premium');
      return false;
    }

    setDismissedIds((ids) => [...ids, attraction.id]);
    await addSavedAttraction(attraction);
    return true;
  };

  const skipPlace = async (attraction: Attraction) => {
    setDismissedIds((ids) => [...ids, attraction.id]);
    await recordInteraction(attraction, 'skipped');
  };

  const revealPlace = async (attraction: Attraction) => {
    await recordInteraction(attraction, 'viewed');
  };

  const addToItinerary = async (attraction: Attraction) => {
    const saved = await savePlace(attraction);
    if (!saved) return;
    await recordInteraction(attraction, 'added_to_itinerary');
    router.push('/itinerary');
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
      <View style={styles.header}>
        <View>
          <Text style={styles.destination}>{selectedDestination}</Text>
          <Text style={styles.instructions}>Swipe right to save. Swipe left to skip.</Text>
        </View>
        <Pressable onPress={() => router.push('/destination')} style={styles.changeButton}>
          <Ionicons name="swap-horizontal-outline" size={18} color={colours.blue} />
          <Text style={styles.changeText}>Change</Text>
        </Pressable>
      </View>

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
      ) : rankedAttractions.length === 0 ? (
        <View style={styles.state}>
          <Ionicons name="map-outline" size={42} color={colours.blue} />
          <Text style={styles.stateTitle}>No attractions found</Text>
          <Text style={styles.stateText}>Try another destination or reset recommendations in Profile.</Text>
        </View>
      ) : (
        <SwipeFeed
          attractions={rankedAttractions}
          onSave={savePlace}
          onSkip={skipPlace}
          onReveal={revealPlace}
          onAddToItinerary={addToItinerary}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  destination: {
    ...typography.h2,
    color: colours.ink,
  },
  instructions: {
    color: colours.muted,
    fontWeight: '700',
  },
  changeButton: {
    borderRadius: radius.md,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    minHeight: 42,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  changeText: {
    color: colours.blue,
    fontWeight: '900',
  },
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    padding: spacing.xl,
  },
  stateTitle: {
    ...typography.h2,
    color: colours.ink,
    textAlign: 'center',
  },
  stateText: {
    color: colours.muted,
    fontWeight: '700',
    textAlign: 'center',
  },
});
