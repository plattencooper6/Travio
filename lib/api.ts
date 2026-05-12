import { mockAttractions } from '../data/mockAttractions';
import { mockFriends } from '../data/mockFriends';
import { Attraction } from '../types/attraction';
import { searchTripadvisorLocations, TRIPADVISOR_BATCH_SIZE } from './tripadvisor';

const attractionCache = new Map<string, Attraction[]>();

function cacheKey(destination: string) {
  return destination.trim().toLowerCase();
}

function fallbackAttractionsForDestination(destination: string): Attraction[] {
  const query = destination.trim().toLowerCase();

  if (!query) return [];
  if (query.includes('gold coast') || query.includes('surfers') || query.includes('broadbeach')) {
    return mockAttractions.filter(
      (attraction) =>
        attraction.address.includes('QLD') ||
        attraction.distanceText.toLowerCase().includes('gold coast') ||
        attraction.distanceText.toLowerCase().includes('surfers')
    ).slice(0, TRIPADVISOR_BATCH_SIZE);
  }

  if (query.includes('adelaide') || query.includes('south australia') || query.includes('sa')) {
    return mockAttractions.filter((attraction) => attraction.address.includes('SA')).slice(0, TRIPADVISOR_BATCH_SIZE);
  }

  return mockAttractions.slice(0, TRIPADVISOR_BATCH_SIZE);
}

function mergeAttractionBatches(primary: Attraction[], fallback: Attraction[]) {
  const seen = new Set<string>();
  return [...primary, ...fallback].filter((attraction) => {
    if (seen.has(attraction.id)) return false;
    seen.add(attraction.id);
    return true;
  }).slice(0, TRIPADVISOR_BATCH_SIZE);
}

export function getInstantAttractionsForDestination(destination: string): Attraction[] {
  return attractionCache.get(cacheKey(destination)) ?? fallbackAttractionsForDestination(destination);
}

export async function getAttractionsForDestination(destination: string): Promise<Attraction[]> {
  const key = cacheKey(destination);
  if (!key) return [];

  const fallback = fallbackAttractionsForDestination(destination);

  try {
    const tripadvisorAttractions = await searchTripadvisorLocations(destination, 'attractions');
    const attractions = mergeAttractionBatches(tripadvisorAttractions, fallback);
    attractionCache.set(key, attractions);
    return attractions;
  } catch {
    attractionCache.set(key, fallback);
    return fallback;
  }
}

export async function getFriendTravelRecommendations() {
  return mockFriends;
}

// This file is intentionally thin so real data sources can replace the mock layer later.
// A production app should call a backend that normalises Tripadvisor, Google Places and app data.
