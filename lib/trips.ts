import { Attraction } from '../types/attraction';
import { Itinerary, ItineraryDay, ItineraryOptions } from '../types/itinerary';
import { TravelPace } from '../types/preferences';
import { Trip, TripCompletionState, TripItineraryDay, TripItineraryItem } from '../types/trip';
import { generateLogicalItinerary, themeForDay } from './itineraryGenerator';

export const FREE_ACTIVE_TRIP_LIMIT = 1;

const paceCapacity: Record<TravelPace, number> = {
  relaxed: 2,
  normal: 3,
  packed: 4,
};

export function tripStopKey(day: Pick<TripItineraryDay, 'dayNumber'>, item: Pick<TripItineraryItem, 'time' | 'attractionId'>) {
  return `${day.dayNumber}-${item.time}-${item.attractionId}`;
}

export function tripDayKey(day: Pick<TripItineraryDay, 'dayNumber'>) {
  return `day-${day.dayNumber}`;
}

function createTripId() {
  return `trip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function tripTitleForDestination(destination: string) {
  const clean = destination.trim();
  return clean ? `${clean} trip` : 'Travio trip';
}

function placesForItinerary(itinerary: Itinerary, savedPlaces: Attraction[]) {
  const ids = new Set(itinerary.days.flatMap((day) => day.items.map((item) => item.attractionId)));
  const matching = savedPlaces.filter((place) => ids.has(place.id));
  return matching.length ? matching : savedPlaces;
}

function normaliseCompletionState(state?: Partial<TripCompletionState>): TripCompletionState {
  return {
    completedStops: state?.completedStops ?? {},
    completedDays: state?.completedDays ?? {},
  };
}

function withCompletion(day: TripItineraryDay, completionState: TripCompletionState): TripItineraryDay {
  return {
    ...day,
    items: day.items.map((item) => ({
      ...item,
      completed: Boolean(completionState.completedStops[tripStopKey(day, item)]),
    })),
  };
}

export function itineraryDayToTripDay(day: ItineraryDay, destination: string): TripItineraryDay {
  const theme = themeForDay(day.items, destination);
  const firstImage = day.items.find((item) => item.imageUrl)?.imageUrl;

  return {
    ...day,
    title: day.title || `Day ${day.dayNumber}: ${theme}`,
    theme,
    coverImageUrl: firstImage,
    items: day.items,
  };
}

export function itineraryToTrip(itinerary: Itinerary, savedPlaces: Attraction[], title?: string): Trip {
  const now = new Date().toISOString();
  const completionState = normaliseCompletionState();
  const trip: Trip = {
    id: itinerary.id.startsWith('trip-') ? itinerary.id : createTripId(),
    title: title?.trim() || tripTitleForDestination(itinerary.destination),
    destination: itinerary.destination,
    savedPlaces: placesForItinerary(itinerary, savedPlaces),
    itineraryDays: itinerary.days.map((day) => itineraryDayToTripDay(day, itinerary.destination)),
    createdAt: itinerary.createdAt || now,
    updatedAt: now,
    isArchived: false,
    completionState,
    premiumData: {
      passBarcodeMessage: `travio:trip:${itinerary.id}`,
    },
  };

  return {
    ...trip,
    itineraryDays: trip.itineraryDays.map((day) => withCompletion(day, completionState)),
  };
}

export function tripToItinerary(trip: Trip): Itinerary {
  return {
    id: trip.id,
    destination: trip.destination,
    createdAt: trip.createdAt,
    days: trip.itineraryDays.map((day) => ({
      dayNumber: day.dayNumber,
      title: day.title,
      items: day.items.map(({ completed: _completed, ...item }) => item),
    })),
  };
}

export function activeTrips(trips: Trip[]) {
  return trips.filter((trip) => !trip.isArchived);
}

export function canCreateTrip(trips: Trip[], isPremium: boolean) {
  return isPremium || activeTrips(trips).length < FREE_ACTIVE_TRIP_LIMIT;
}

export async function buildTripFromSavedPlaces(
  destination: string,
  savedPlaces: Attraction[],
  travelPace: TravelPace,
  title?: string
) {
  const options: ItineraryOptions = {
    numberOfDays: Math.max(1, Math.ceil(savedPlaces.length / paceCapacity[travelPace])),
    startTime: '09:00',
    travelPace,
  };
  const itinerary = await generateLogicalItinerary(destination, savedPlaces, options);
  return itineraryToTrip(itinerary, savedPlaces, title);
}

export async function regenerateTripItinerary(trip: Trip, travelPace: TravelPace, sourcePlaces = trip.savedPlaces): Promise<Trip> {
  const regenerated = await buildTripFromSavedPlaces(trip.destination, sourcePlaces, travelPace, trip.title);
  const now = new Date().toISOString();

  return {
    ...trip,
    savedPlaces: sourcePlaces,
    itineraryDays: regenerated.itineraryDays,
    completionState: normaliseCompletionState(),
    updatedAt: now,
    premiumData: {
      ...trip.premiumData,
      passBarcodeMessage: trip.premiumData?.passBarcodeMessage ?? `travio:trip:${trip.id}`,
    },
  };
}

export function renameTripValue(trip: Trip, title: string): Trip {
  return {
    ...trip,
    title: title.trim() || trip.title,
    updatedAt: new Date().toISOString(),
  };
}

export function archiveTripValue(trip: Trip): Trip {
  return {
    ...trip,
    isArchived: true,
    updatedAt: new Date().toISOString(),
  };
}

export function setTripStopCompletion(trip: Trip, stopKey: string, completed: boolean): Trip {
  const completionState = normaliseCompletionState(trip.completionState);
  const nextCompletedStops = {
    ...completionState.completedStops,
    [stopKey]: completed,
  };
  const nextState = {
    ...completionState,
    completedStops: nextCompletedStops,
  };

  return {
    ...trip,
    completionState: nextState,
    itineraryDays: trip.itineraryDays.map((day) => withCompletion(day, nextState)),
    updatedAt: new Date().toISOString(),
  };
}

export function setTripDayCompletion(trip: Trip, dayNumber: number, completed: boolean): Trip {
  const completionState = normaliseCompletionState(trip.completionState);
  const targetDay = trip.itineraryDays.find((day) => day.dayNumber === dayNumber);
  const nextCompletedStops = { ...completionState.completedStops };

  targetDay?.items.forEach((item) => {
    nextCompletedStops[tripStopKey(targetDay, item)] = completed;
  });

  const nextState = {
    completedDays: {
      ...completionState.completedDays,
      [tripDayKey({ dayNumber })]: completed,
    },
    completedStops: nextCompletedStops,
  };

  return {
    ...trip,
    completionState: nextState,
    itineraryDays: trip.itineraryDays.map((day) => withCompletion(day, nextState)),
    updatedAt: new Date().toISOString(),
  };
}

export function normaliseTrip(value: Partial<Trip>): Trip {
  const now = new Date().toISOString();
  const completionState = normaliseCompletionState(value.completionState);
  const itineraryDays = (value.itineraryDays ?? []).map((day) =>
    withCompletion(
      {
        dayNumber: day.dayNumber,
        title: day.title || `Day ${day.dayNumber}`,
        theme: day.theme || themeForDay(day.items ?? [], value.destination ?? 'your trip'),
        coverImageUrl: day.coverImageUrl ?? day.items?.find((item) => item.imageUrl)?.imageUrl,
        items: day.items ?? [],
      },
      completionState
    )
  );

  return {
    id: value.id ?? createTripId(),
    title: value.title?.trim() || tripTitleForDestination(value.destination ?? 'your trip'),
    destination: value.destination ?? 'your trip',
    startDate: value.startDate,
    endDate: value.endDate,
    savedPlaces: value.savedPlaces ?? [],
    itineraryDays,
    createdAt: value.createdAt ?? now,
    updatedAt: value.updatedAt ?? value.createdAt ?? now,
    isArchived: Boolean(value.isArchived),
    completionState,
    premiumData: value.premiumData,
  };
}
