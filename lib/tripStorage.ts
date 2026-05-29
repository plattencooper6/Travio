import AsyncStorage from '@react-native-async-storage/async-storage';
import { Json } from '../types/database';
import { Itinerary } from '../types/itinerary';
import { Trip } from '../types/trip';
import { isDemoUserId } from './demoAccount';
import { isSupabaseConfigured, supabase } from './supabase';
import { itineraryToTrip, normaliseTrip } from './trips';
import { Attraction } from '../types/attraction';

const TRIPS_KEY = 'travio.trips';

function scopedTripsKey(userId?: string) {
  return userId ? `${TRIPS_KEY}.${userId}` : TRIPS_KEY;
}

function parseTrips(raw: string | null) {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as Partial<Trip>[];
    return Array.isArray(parsed) ? parsed.map(normaliseTrip) : [];
  } catch {
    return [];
  }
}

function sortTrips(trips: Trip[]) {
  return [...trips].sort((first, second) => new Date(second.updatedAt).getTime() - new Date(first.updatedAt).getTime());
}

function mergeTrips(first: Trip[], second: Trip[]) {
  const byId = new Map<string, Trip>();

  [...first, ...second].forEach((trip) => {
    const existing = byId.get(trip.id);
    if (!existing || new Date(trip.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
      byId.set(trip.id, trip);
    }
  });

  return sortTrips([...byId.values()]);
}

async function readLocalTrips(userId?: string) {
  if (!userId) return [];
  return parseTrips(await AsyncStorage.getItem(scopedTripsKey(userId)));
}

async function writeLocalTrips(userId: string | undefined, trips: Trip[]) {
  if (!userId) return;
  await AsyncStorage.setItem(scopedTripsKey(userId), JSON.stringify(sortTrips(trips)));
}

function rowToTrip(row: {
  id: string;
  title: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  itinerary_json: Json;
  saved_places_json: Json;
  completion_json: Json | null;
  premium_json: Json | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}): Trip {
  return normaliseTrip({
    id: row.id,
    title: row.title,
    destination: row.destination,
    startDate: row.start_date ?? undefined,
    endDate: row.end_date ?? undefined,
    itineraryDays: Array.isArray(row.itinerary_json) ? row.itinerary_json as Trip['itineraryDays'] : [],
    savedPlaces: Array.isArray(row.saved_places_json) ? row.saved_places_json as Attraction[] : [],
    completionState: row.completion_json && typeof row.completion_json === 'object' ? row.completion_json as Trip['completionState'] : undefined,
    premiumData: row.premium_json && typeof row.premium_json === 'object' ? row.premium_json as Trip['premiumData'] : undefined,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function tripToRow(trip: Trip, userId: string) {
  return {
    id: trip.id,
    user_id: userId,
    title: trip.title,
    destination: trip.destination,
    start_date: trip.startDate ?? null,
    end_date: trip.endDate ?? null,
    itinerary_json: trip.itineraryDays as unknown as Json,
    saved_places_json: trip.savedPlaces as unknown as Json,
    completion_json: trip.completionState as unknown as Json,
    premium_json: (trip.premiumData ?? null) as Json,
    is_archived: trip.isArchived,
    created_at: trip.createdAt,
    updated_at: trip.updatedAt,
  };
}

async function getRemoteTrips(userId?: string) {
  if (!userId || isDemoUserId(userId) || !isSupabaseConfigured()) return undefined;

  try {
    const { data, error } = await supabase
      .from('trips')
      .select('id,title,destination,start_date,end_date,itinerary_json,saved_places_json,completion_json,premium_json,is_archived,created_at,updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) return undefined;
    return (data ?? []).map(rowToTrip);
  } catch {
    return undefined;
  }
}

async function saveRemoteTrip(userId: string | undefined, trip: Trip) {
  if (!userId || isDemoUserId(userId) || !isSupabaseConfigured()) return false;

  try {
    const { error } = await supabase.from('trips').upsert(tripToRow(trip, userId));
    return !error;
  } catch {
    return false;
  }
}

export async function getTrips(userId?: string) {
  if (!userId) return [];

  const localTrips = await readLocalTrips(userId);
  const remoteTrips = await getRemoteTrips(userId);
  const trips = remoteTrips ? mergeTrips(remoteTrips, localTrips) : localTrips;

  if (remoteTrips) {
    await writeLocalTrips(userId, trips);
  }

  return trips;
}

export async function saveTrips(userId: string | undefined, trips: Trip[]) {
  if (!userId) return [];

  const normalised = sortTrips(trips.map(normaliseTrip));
  await writeLocalTrips(userId, normalised);
  await Promise.all(normalised.map((trip) => saveRemoteTrip(userId, trip)));
  return normalised;
}

export async function saveTrip(userId: string | undefined, trip: Trip) {
  if (!userId) return [];

  const current = await readLocalTrips(userId);
  const normalisedTrip = normaliseTrip(trip);
  const next = mergeTrips([normalisedTrip], current.filter((item) => item.id !== normalisedTrip.id));

  await writeLocalTrips(userId, next);
  void saveRemoteTrip(userId, normalisedTrip);

  return next;
}

export async function migrateLegacyItinerariesToTrips(
  currentTrips: Trip[],
  legacyItineraries: Itinerary[],
  savedPlaces: Attraction[],
  userId?: string
) {
  if (currentTrips.length || !legacyItineraries.length) return currentTrips;

  const migrated = legacyItineraries.map((itinerary) => itineraryToTrip(itinerary, savedPlaces));
  return saveTrips(userId, migrated);
}
