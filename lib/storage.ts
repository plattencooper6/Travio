import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { Attraction } from '../types/attraction';
import { Itinerary } from '../types/itinerary';
import { User } from '../types/user';
import { UserPreferences } from '../types/preferences';
import { deleteRemoteState, getRemoteState, saveRemoteState } from './supabaseRest';

const SESSION_KEY = 'travio.session';
const SAVED_ATTRACTIONS_KEY = 'travio.savedAttractions';
const ITINERARIES_KEY = 'travio.itineraries';
const USER_PREFERENCES_KEY = 'travio.userPreferences';
const SELECTED_DESTINATION_KEY = 'travio.selectedDestination';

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

async function saveJsonState(key: string, value: unknown) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
  void saveRemoteState(key, value);
}

async function getJsonState<T>(key: string, fallback: T) {
  const localRaw = await AsyncStorage.getItem(key);
  if (localRaw) return parseJson<T>(localRaw, fallback);

  const remote = await getRemoteState<T>(key);
  if (remote !== undefined) {
    await AsyncStorage.setItem(key, JSON.stringify(remote));
    return remote;
  }

  return fallback;
}

async function removeJsonState(key: string) {
  await AsyncStorage.removeItem(key);
  void deleteRemoteState(key);
}

async function saveStringState(key: string, value: string) {
  await AsyncStorage.setItem(key, value);
  void saveRemoteState(key, value);
}

async function getStringState(key: string) {
  const local = await AsyncStorage.getItem(key);
  if (local) return local;

  const remote = await getRemoteState<string>(key);
  if (remote !== undefined) {
    await AsyncStorage.setItem(key, remote);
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

export async function saveAttraction(attraction: Attraction) {
  const saved = dedupeAttractions(await getSavedAttractions());
  const next = saved.some((item) => item.id === attraction.id) ? saved : [...saved, attraction];
  await saveJsonState(SAVED_ATTRACTIONS_KEY, next);
  return next;
}

export async function removeSavedAttraction(id: string) {
  const next = (await getSavedAttractions()).filter((item) => item.id !== id);
  await saveJsonState(SAVED_ATTRACTIONS_KEY, next);
  return next;
}

export async function getSavedAttractions() {
  return dedupeAttractions(await getJsonState<Attraction[]>(SAVED_ATTRACTIONS_KEY, []));
}

export async function clearSavedAttractions() {
  await removeJsonState(SAVED_ATTRACTIONS_KEY);
}

export async function saveItinerary(itinerary: Itinerary) {
  const itineraries = await getItineraries();
  const next = [itinerary, ...itineraries.filter((item) => item.id !== itinerary.id)];
  await saveJsonState(ITINERARIES_KEY, next);
  return next;
}

export async function getItineraries() {
  return getJsonState<Itinerary[]>(ITINERARIES_KEY, []);
}

export async function saveUserPreferences(preferences: UserPreferences) {
  await saveJsonState(USER_PREFERENCES_KEY, preferences);
}

export async function getUserPreferences() {
  return getJsonState<UserPreferences | null>(USER_PREFERENCES_KEY, null);
}

export async function resetUserPreferences() {
  await removeJsonState(USER_PREFERENCES_KEY);
}

export async function saveSelectedDestination(destination: string) {
  await saveStringState(SELECTED_DESTINATION_KEY, destination);
}

export async function getSelectedDestination() {
  return getStringState(SELECTED_DESTINATION_KEY);
}

export async function clearSelectedDestination() {
  await removeJsonState(SELECTED_DESTINATION_KEY);
}
