import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Attraction } from '../types/attraction';
import { Itinerary } from '../types/itinerary';
import { UserPreferences } from '../types/preferences';
import { Trip } from '../types/trip';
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
import { getTrips, migrateLegacyItinerariesToTrips, saveTrip } from '../lib/tripStorage';
import {
  createDefaultPreferences,
  InteractionKind,
  recordAttractionInteraction,
  recordDestinationSearch,
} from '../lib/userPreferences';
import {
  archiveTripValue,
  buildTripFromSavedPlaces,
  canCreateTrip,
  regenerateTripItinerary,
  renameTripValue,
  setTripDayCompletion,
  setTripStopCompletion,
  tripToItinerary,
} from '../lib/trips';

type AppDataContextValue = {
  savedAttractions: Attraction[];
  trips: Trip[];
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
  createTripFromSavedPlaces: () => Promise<Trip>;
  renameTrip: (tripId: string, title: string) => Promise<void>;
  archiveTrip: (tripId: string) => Promise<void>;
  toggleTripStopCompletion: (tripId: string, stopKey: string, completed: boolean) => Promise<void>;
  markTripDayComplete: (tripId: string, dayNumber: number, completed: boolean) => Promise<void>;
  regenerateTrip: (tripId: string) => Promise<void>;
  addPlaceToTrip: (tripId: string, place: Attraction) => Promise<void>;
  removePlaceFromTrip: (tripId: string, placeId: string) => Promise<void>;
  resetRecommendations: () => Promise<void>;
};

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const { user, updateUser } = useAuth();
  const [savedAttractions, setSavedAttractions] = useState<Attraction[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedDestination, setSelectedDestination] = useState('');
  const [preferences, setPreferences] = useState<UserPreferences>(createDefaultPreferences());
  const [isLoading, setIsLoading] = useState(true);
  const itineraries = useMemo(
    () => trips.filter((trip) => !trip.isArchived).map(tripToItinerary),
    [trips]
  );

  useEffect(() => {
    let mounted = true;

    async function load() {
      setIsLoading(true);

      if (!user) {
        setSavedAttractions([]);
        setTrips([]);
        setSelectedDestination('');
        setPreferences(createDefaultPreferences());
        setIsLoading(false);
        return;
      }

      const [saved, savedTrips, legacyItineraries, storedDestination, storedPreferences] = await Promise.all([
        getSavedAttractions(user.id),
        getTrips(user.id),
        getItineraries(user.id),
        getSelectedDestination(user.id),
        getUserPreferences(user.id),
      ]);
      const migratedTrips = await migrateLegacyItinerariesToTrips(savedTrips, legacyItineraries, saved, user.id);

      if (!mounted) return;
      setSavedAttractions(saved);
      setTrips(migratedTrips);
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

  const persistTrip = useCallback(
    async (trip: Trip) => {
      if (!user) {
        throw new Error('Please sign in to save trips.');
      }

      const nextTrips = await saveTrip(user.id, trip);
      setTrips(nextTrips);
      return nextTrips;
    },
    [user]
  );

  const addItinerary = useCallback(
    async (itinerary: Itinerary) => {
      if (!user) {
        throw new Error('Please sign in to save trips.');
      }

      if (!canCreateTrip(trips, user.isPremium)) {
        throw new Error('Free accounts can generate one travel plan. Activate Premium for unlimited plans.');
      }

      void saveItinerary(itinerary, user.id).catch(() => undefined);
      const trip = await buildTripFromSavedPlaces(itinerary.destination, savedAttractions, preferences.preferredTravelPace);
      const nextTrip = {
        ...trip,
        id: itinerary.id,
        title: trip.title,
        itineraryDays: itinerary.days.map((day) => ({
          ...day,
          theme: day.title.replace(/^Day\s+\d+:\s*/i, '') || day.title,
          coverImageUrl: day.items.find((item) => item.imageUrl)?.imageUrl,
          items: day.items,
        })),
        createdAt: itinerary.createdAt,
        updatedAt: new Date().toISOString(),
      };
      await persistTrip(nextTrip);
    },
    [persistTrip, preferences.preferredTravelPace, savedAttractions, trips, user]
  );

  const createTripFromSavedPlaces = useCallback(async () => {
    if (!user) {
      throw new Error('Please sign in to save trips.');
    }

    if (!savedAttractions.length) {
      throw new Error('Save places and generate your first itinerary.');
    }

    if (!canCreateTrip(trips, user.isPremium)) {
      throw new Error('Free accounts can save one active trip. Upgrade to Premium for unlimited trips.');
    }

    const trip = await buildTripFromSavedPlaces(
      selectedDestination || 'your trip',
      savedAttractions,
      preferences.preferredTravelPace
    );
    await persistTrip(trip);
    return trip;
  }, [persistTrip, preferences.preferredTravelPace, savedAttractions, selectedDestination, trips, user]);

  const updateTripById = useCallback(
    async (tripId: string, updater: (trip: Trip) => Trip | Promise<Trip>) => {
      const currentTrip = trips.find((trip) => trip.id === tripId);
      if (!currentTrip) {
        throw new Error('Trip not found.');
      }

      const nextTrip = await updater(currentTrip);
      await persistTrip(nextTrip);
    },
    [persistTrip, trips]
  );

  const renameTrip = useCallback(
    async (tripId: string, title: string) => {
      await updateTripById(tripId, (trip) => renameTripValue(trip, title));
    },
    [updateTripById]
  );

  const archiveTrip = useCallback(
    async (tripId: string) => {
      await updateTripById(tripId, archiveTripValue);
    },
    [updateTripById]
  );

  const toggleTripStopCompletion = useCallback(
    async (tripId: string, stopKey: string, completed: boolean) => {
      await updateTripById(tripId, (trip) => setTripStopCompletion(trip, stopKey, completed));
    },
    [updateTripById]
  );

  const markTripDayComplete = useCallback(
    async (tripId: string, dayNumber: number, completed: boolean) => {
      await updateTripById(tripId, (trip) => setTripDayCompletion(trip, dayNumber, completed));
    },
    [updateTripById]
  );

  const regenerateTrip = useCallback(
    async (tripId: string) => {
      await updateTripById(tripId, (trip) => regenerateTripItinerary(trip, preferences.preferredTravelPace));
    },
    [preferences.preferredTravelPace, updateTripById]
  );

  const addPlaceToTrip = useCallback(
    async (tripId: string, place: Attraction) => {
      await updateTripById(tripId, (trip) => {
        const nextPlaces = trip.savedPlaces.some((savedPlace) => savedPlace.id === place.id)
          ? trip.savedPlaces
          : [...trip.savedPlaces, place];
        return regenerateTripItinerary(trip, preferences.preferredTravelPace, nextPlaces);
      });
    },
    [preferences.preferredTravelPace, updateTripById]
  );

  const removePlaceFromTrip = useCallback(
    async (tripId: string, placeId: string) => {
      await updateTripById(tripId, (trip) => {
        const nextPlaces = trip.savedPlaces.filter((place) => place.id !== placeId);
        return regenerateTripItinerary(trip, preferences.preferredTravelPace, nextPlaces);
      });
    },
    [preferences.preferredTravelPace, updateTripById]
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
      trips,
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
      createTripFromSavedPlaces,
      renameTrip,
      archiveTrip,
      toggleTripStopCompletion,
      markTripDayComplete,
      regenerateTrip,
      addPlaceToTrip,
      removePlaceFromTrip,
      resetRecommendations,
    }),
    [
      addItinerary,
      addPlaceToTrip,
      addSavedAttraction,
      archiveTrip,
      clearSavedPlaces,
      createTripFromSavedPlaces,
      isLoading,
      itineraries,
      markTripDayComplete,
      persistPreferences,
      preferences,
      regenerateTrip,
      recordInteraction,
      removeSavedPlace,
      removePlaceFromTrip,
      renameTrip,
      savedAttractions,
      selectedDestination,
      setDestination,
      toggleTripStopCompletion,
      trips,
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
