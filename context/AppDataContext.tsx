import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Attraction } from '../types/attraction';
import { Itinerary } from '../types/itinerary';
import { UserPreferences } from '../types/preferences';
import { useAuth } from './AuthContext';
import {
  clearSavedAttractions,
  getItineraries,
  getSavedAttractions,
  getSelectedDestination,
  getUserPreferences,
  removeSavedAttraction,
  resetUserPreferences,
  saveAttraction,
  saveItinerary,
  saveSelectedDestination,
  saveUserPreferences,
} from '../lib/storage';
import {
  createDefaultPreferences,
  InteractionKind,
  recordAttractionInteraction,
  recordDestinationSearch,
} from '../lib/userPreferences';

const FREE_ITINERARY_LIMIT = 1;

type AppDataContextValue = {
  savedAttractions: Attraction[];
  itineraries: Itinerary[];
  selectedDestination: string;
  preferences: UserPreferences;
  isLoading: boolean;
  setDestination: (destination: string) => Promise<void>;
  updatePreferences: (preferences: UserPreferences) => Promise<void>;
  recordInteraction: (attraction: Attraction, kind: InteractionKind) => Promise<void>;
  addSavedAttraction: (attraction: Attraction) => Promise<void>;
  removeSavedPlace: (attraction: Attraction) => Promise<void>;
  clearSavedPlaces: () => Promise<void>;
  addItinerary: (itinerary: Itinerary) => Promise<void>;
  resetRecommendations: () => Promise<void>;
};

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const { user, updateUser } = useAuth();
  const [savedAttractions, setSavedAttractions] = useState<Attraction[]>([]);
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [selectedDestination, setSelectedDestination] = useState('');
  const [preferences, setPreferences] = useState<UserPreferences>(createDefaultPreferences());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function load() {
      setIsLoading(true);

      if (!user) {
        setSavedAttractions([]);
        setItineraries([]);
        setSelectedDestination('');
        setPreferences(createDefaultPreferences());
        setIsLoading(false);
        return;
      }

      const [saved, savedItineraries, storedDestination, storedPreferences] = await Promise.all([
        getSavedAttractions(user.id),
        getItineraries(user.id),
        getSelectedDestination(user.id),
        getUserPreferences(user.id),
      ]);

      if (!mounted) return;
      setSavedAttractions(saved);
      setItineraries(savedItineraries);
      setSelectedDestination(storedDestination ?? '');
      setPreferences(storedPreferences ?? user?.preferences ?? createDefaultPreferences());
      setIsLoading(false);
    }

    load();

    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const persistPreferences = useCallback(
    async (nextPreferences: UserPreferences) => {
      setPreferences(nextPreferences);
      await saveUserPreferences(nextPreferences, user?.id);
      if (user) {
        await updateUser((current) => ({ ...current, preferences: nextPreferences }));
      }
    },
    [updateUser, user]
  );

  const setDestination = useCallback(
    async (destination: string) => {
      const cleanDestination = destination.trim();
      setSelectedDestination(cleanDestination);
      await saveSelectedDestination(cleanDestination, user?.id);
      if (cleanDestination) {
        await persistPreferences(recordDestinationSearch(preferences, cleanDestination));
      }
    },
    [persistPreferences, preferences, user?.id]
  );

  const recordInteraction = useCallback(
    async (attraction: Attraction, kind: InteractionKind) => {
      await persistPreferences(recordAttractionInteraction(preferences, attraction, kind));
    },
    [persistPreferences, preferences]
  );

  const addSavedAttraction = useCallback(
    async (attraction: Attraction) => {
      const nextSaved = await saveAttraction(attraction, user?.id);
      setSavedAttractions(nextSaved);
      await recordInteraction(attraction, 'saved');
      if (user) {
        await updateUser((current) => ({
          ...current,
          savedAttractions: nextSaved.map((item) => item.id),
        }));
      }
    },
    [recordInteraction, updateUser, user]
  );

  const removeSavedPlace = useCallback(
    async (attraction: Attraction) => {
      const nextSaved = await removeSavedAttraction(attraction.id, user?.id);
      setSavedAttractions(nextSaved);
      await recordInteraction(attraction, 'removed');
      if (user) {
        await updateUser((current) => ({
          ...current,
          savedAttractions: nextSaved.map((item) => item.id),
        }));
      }
    },
    [recordInteraction, updateUser, user]
  );

  const clearSavedPlaces = useCallback(async () => {
    await clearSavedAttractions(user?.id);
    setSavedAttractions([]);
    if (user) {
      await updateUser((current) => ({ ...current, savedAttractions: [] }));
    }
  }, [updateUser, user]);

  const addItinerary = useCallback(
    async (itinerary: Itinerary) => {
      if (user && !user.isPremium && itineraries.length >= FREE_ITINERARY_LIMIT) {
        throw new Error('Free accounts can generate one travel plan. Activate Premium for unlimited plans.');
      }

      const nextItineraries = await saveItinerary(itinerary, user?.id);
      setItineraries(nextItineraries);
    },
    [itineraries.length, user]
  );

  const resetRecommendations = useCallback(async () => {
    const nextPreferences = {
      ...createDefaultPreferences(),
      favouriteCategories: preferences.favouriteCategories,
      preferredActivityTypes: preferences.preferredActivityTypes,
      preferredTravelPace: preferences.preferredTravelPace,
      budgetPreference: preferences.budgetPreference,
    };
    await resetUserPreferences(user?.id);
    await persistPreferences(nextPreferences);
  }, [persistPreferences, preferences, user?.id]);

  const value = useMemo(
    () => ({
      savedAttractions,
      itineraries,
      selectedDestination,
      preferences,
      isLoading,
      setDestination,
      updatePreferences: persistPreferences,
      recordInteraction,
      addSavedAttraction,
      removeSavedPlace,
      clearSavedPlaces,
      addItinerary,
      resetRecommendations,
    }),
    [
      addItinerary,
      addSavedAttraction,
      clearSavedPlaces,
      isLoading,
      itineraries,
      persistPreferences,
      preferences,
      recordInteraction,
      removeSavedPlace,
      savedAttractions,
      selectedDestination,
      setDestination,
      resetRecommendations,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const value = useContext(AppDataContext);
  if (!value) {
    throw new Error('useAppData must be used within AppDataProvider');
  }
  return value;
}
