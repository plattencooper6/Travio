import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { Attraction } from '../types/attraction';
import { Itinerary } from '../types/itinerary';
import { User } from '../types/user';
import { UserPreferences } from '../types/preferences';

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
  const saved = await getSavedAttractions();
  const next = saved.some((item) => item.id === attraction.id) ? saved : [...saved, attraction];
  await AsyncStorage.setItem(SAVED_ATTRACTIONS_KEY, JSON.stringify(next));
  return next;
}

export async function removeSavedAttraction(id: string) {
  const next = (await getSavedAttractions()).filter((item) => item.id !== id);
  await AsyncStorage.setItem(SAVED_ATTRACTIONS_KEY, JSON.stringify(next));
  return next;
}

export async function getSavedAttractions() {
  return parseJson<Attraction[]>(await AsyncStorage.getItem(SAVED_ATTRACTIONS_KEY), []);
}

export async function clearSavedAttractions() {
  await AsyncStorage.removeItem(SAVED_ATTRACTIONS_KEY);
}

export async function saveItinerary(itinerary: Itinerary) {
  const itineraries = await getItineraries();
  const next = [itinerary, ...itineraries.filter((item) => item.id !== itinerary.id)];
  await AsyncStorage.setItem(ITINERARIES_KEY, JSON.stringify(next));
  return next;
}

export async function getItineraries() {
  return parseJson<Itinerary[]>(await AsyncStorage.getItem(ITINERARIES_KEY), []);
}

export async function saveUserPreferences(preferences: UserPreferences) {
  await AsyncStorage.setItem(USER_PREFERENCES_KEY, JSON.stringify(preferences));
}

export async function getUserPreferences() {
  return parseJson<UserPreferences | null>(await AsyncStorage.getItem(USER_PREFERENCES_KEY), null);
}

export async function resetUserPreferences() {
  await AsyncStorage.removeItem(USER_PREFERENCES_KEY);
}

export async function saveSelectedDestination(destination: string) {
  await AsyncStorage.setItem(SELECTED_DESTINATION_KEY, destination);
}

export async function getSelectedDestination() {
  return AsyncStorage.getItem(SELECTED_DESTINATION_KEY);
}

export async function clearSelectedDestination() {
  await AsyncStorage.removeItem(SELECTED_DESTINATION_KEY);
}
