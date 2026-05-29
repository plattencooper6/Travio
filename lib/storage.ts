import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { Attraction } from '../types/attraction';
import { Itinerary } from '../types/itinerary';
import { User } from '../types/user';
import { UserPreferences } from '../types/preferences';
import { deleteRemoteState, getRemoteState, isSupabaseRestConfigured, saveRemoteState } from './supabaseRest';
import { isDemoUserId } from './demoAccount';

const SESSION_KEY = 'travio.session';
const SAVED_ATTRACTIONS_KEY = 'travio.savedAttractions';
const ITINERARIES_KEY = 'travio.itineraries';
const USER_PREFERENCES_KEY = 'travio.userPreferences';
const SELECTED_DESTINATION_KEY = 'travio.selectedDestination';
const PREMIUM_INTRO_KEY = 'travio.premiumIntro';

type SaveStateOptions = {
  requireRemote?: boolean;
  errorMessage?: string;
};

export type PremiumIntroState = {
  introSeen: boolean;
  discountSeen: boolean;
  premiumUnlocked: boolean;
  updatedAt?: string;
};

const defaultPremiumIntroState: PremiumIntroState = {
  introSeen: false,
  discountSeen: false,
  premiumUnlocked: false,
};

function scopedStateKey(key: string, userId?: string) {
  return userId ? `${key}.${userId}` : key;
}

async function setSecureItem(key: string, value: string) {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

async function getSecureItem(key: string) {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }

  return SecureStore.getItemAsync(key);
}

async function deleteSecureItem(key: string) {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }

  await SecureStore.deleteItemAsync(key);
}

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function dedupeAttractions(attractions: Attraction[]) {
  const seen = new Set<string>();
  return attractions.filter((attraction) => {
    if (seen.has(attraction.id)) return false;
    seen.add(attraction.id);
    return true;
  });
}

async function saveJsonState(key: string, value: unknown, userId?: string, options: SaveStateOptions = {}) {
  const stateKey = scopedStateKey(key, userId);

  if (isDemoUserId(userId)) {
    await AsyncStorage.setItem(stateKey, JSON.stringify(value));
    return;
  }

  if (options.requireRemote) {
    if (!userId || !isSupabaseRestConfigured()) {
      throw new Error(options.errorMessage ?? 'Could not sync your account data. Please try again.');
    }

    const remoteSaved = await saveRemoteState(stateKey, value, userId);
    if (!remoteSaved) {
      throw new Error(options.errorMessage ?? 'Could not sync your account data. Please try again.');
    }

    await AsyncStorage.setItem(stateKey, JSON.stringify(value));
    return;
  }

  await AsyncStorage.setItem(stateKey, JSON.stringify(value));
  void saveRemoteState(stateKey, value, userId);
}

async function getJsonState<T>(key: string, fallback: T, userId?: string) {
  const stateKey = scopedStateKey(key, userId);
  const localRaw = await AsyncStorage.getItem(stateKey);
  if (localRaw) return parseJson<T>(localRaw, fallback);

  if (isDemoUserId(userId)) return fallback;

  const remote = await getRemoteState<T>(stateKey, userId);
  if (remote !== undefined) {
    await AsyncStorage.setItem(stateKey, JSON.stringify(remote));
    return remote;
  }

  return fallback;
}

async function removeJsonState(key: string, userId?: string) {
  const stateKey = scopedStateKey(key, userId);
  await AsyncStorage.removeItem(stateKey);
  if (isDemoUserId(userId)) return;
  void deleteRemoteState(stateKey, userId);
}

async function saveStringState(key: string, value: string, userId?: string) {
  const stateKey = scopedStateKey(key, userId);
  await AsyncStorage.setItem(stateKey, value);
  if (isDemoUserId(userId)) return;
  void saveRemoteState(stateKey, value, userId);
}

async function getStringState(key: string, userId?: string) {
  const stateKey = scopedStateKey(key, userId);
  const local = await AsyncStorage.getItem(stateKey);
  if (local) return local;

  if (isDemoUserId(userId)) return null;

  const remote = await getRemoteState<string>(stateKey, userId);
  if (remote !== undefined) {
    await AsyncStorage.setItem(stateKey, remote);
    return remote;
  }

  return null;
}

export async function saveSession(user: User) {
  await setSecureItem(SESSION_KEY, JSON.stringify(user));
}

export async function getSession() {
  return parseJson<User | null>(await getSecureItem(SESSION_KEY), null);
}

export async function clearSession() {
  await deleteSecureItem(SESSION_KEY);
}

export async function saveAttraction(attraction: Attraction, userId?: string) {
  const saved = dedupeAttractions(await getSavedAttractions(userId));
  const next = saved.some((item) => item.id === attraction.id)
    ? saved.map((item) => (item.id === attraction.id ? { ...item, ...attraction } : item))
    : [...saved, attraction];
  await saveJsonState(SAVED_ATTRACTIONS_KEY, next, userId);
  return next;
}

export async function removeSavedAttraction(id: string, userId?: string) {
  const next = (await getSavedAttractions(userId)).filter((item) => item.id !== id);
  await saveJsonState(SAVED_ATTRACTIONS_KEY, next, userId);
  return next;
}

export async function getSavedAttractions(userId?: string) {
  if (!userId) return [];
  return dedupeAttractions(await getJsonState<Attraction[]>(SAVED_ATTRACTIONS_KEY, [], userId));
}

export async function clearSavedAttractions(userId?: string) {
  await removeJsonState(SAVED_ATTRACTIONS_KEY, userId);
}

export async function saveItinerary(itinerary: Itinerary, userId?: string) {
  const itineraries = await getItineraries(userId);
  const next = [itinerary, ...itineraries.filter((item) => item.id !== itinerary.id)];
  await saveJsonState(ITINERARIES_KEY, next, userId, {
    requireRemote: Boolean(userId),
    errorMessage: 'Could not save this travel plan to your account. Please try again.',
  });
  return next;
}

export async function getItineraries(userId?: string) {
  if (!userId) return [];
  return getJsonState<Itinerary[]>(ITINERARIES_KEY, [], userId);
}

export async function saveUserPreferences(preferences: UserPreferences, userId?: string) {
  await saveJsonState(USER_PREFERENCES_KEY, preferences, userId);
}

export async function getUserPreferences(userId?: string) {
  if (!userId) return null;
  return getJsonState<UserPreferences | null>(USER_PREFERENCES_KEY, null, userId);
}

export async function resetUserPreferences(userId?: string) {
  await removeJsonState(USER_PREFERENCES_KEY, userId);
}

export async function saveSelectedDestination(destination: string, userId?: string) {
  await saveStringState(SELECTED_DESTINATION_KEY, destination, userId);
}

export async function getSelectedDestination(userId?: string) {
  if (!userId) return null;
  return getStringState(SELECTED_DESTINATION_KEY, userId);
}

export async function clearSelectedDestination(userId?: string) {
  await removeJsonState(SELECTED_DESTINATION_KEY, userId);
}

function normalisePremiumIntroState(value: Partial<PremiumIntroState> | null | undefined): PremiumIntroState {
  return {
    introSeen: Boolean(value?.introSeen),
    discountSeen: Boolean(value?.discountSeen),
    premiumUnlocked: Boolean(value?.premiumUnlocked),
    updatedAt: value?.updatedAt,
  };
}

export async function getPremiumIntroState(userId?: string) {
  if (!userId) return defaultPremiumIntroState;
  const stored = await getJsonState<PremiumIntroState>(PREMIUM_INTRO_KEY, defaultPremiumIntroState, userId);
  return normalisePremiumIntroState(stored);
}

export async function savePremiumIntroState(
  state: PremiumIntroState,
  userId?: string,
  options: SaveStateOptions = {}
) {
  const next = normalisePremiumIntroState({
    ...state,
    updatedAt: new Date().toISOString(),
  });

  await saveJsonState(PREMIUM_INTRO_KEY, next, userId, {
    ...options,
    errorMessage: options.errorMessage ?? 'Could not save your Premium access. Please try again.',
  });

  return next;
}
