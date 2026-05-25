import { attractionCategories, mockAttractions } from '../data/mockAttractions';
import { Attraction } from '../types/attraction';
import { FriendTravel } from '../types/friendTravel';
import { fallbackTravelImage } from './placeImages';
import { resolveDestinationWithLocationIq } from './locationIq';
import {
  getTripadvisorLocationDetails,
  getTripadvisorLocationPhotos,
  searchTripadvisorLocations,
  TRIPADVISOR_BATCH_SIZE,
} from './tripadvisor';
import { normaliseCategory, uniqueValues } from './userPreferences';

const attractionCache = new Map<string, Attraction[]>();
export const FEED_BATCH_SIZE = TRIPADVISOR_BATCH_SIZE;
const MIN_FALLBACK_POOL_SIZE = 60;

function cacheKey(destination: string, preferredCategories: string[] = []) {
  const preferenceKey = uniqueValues(preferredCategories.map(normaliseCategory)).sort().join('|');
  return `${destination.trim().toLowerCase()}::${preferenceKey}`;
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'destination';
}

function isSouthAustraliaQuery(query: string) {
  return query.includes('adelaide') || query.includes('south australia') || /\bsa\b/.test(query);
}

function isGoldCoastQuery(query: string) {
  return query.includes('gold coast') || query.includes('surfers') || query.includes('broadbeach');
}

function matchingMockAttractions(destination: string) {
  const query = destination.trim().toLowerCase();

  if (!query) return [];
  if (isGoldCoastQuery(query)) {
    return mockAttractions.filter(
      (attraction) =>
        attraction.address.includes('QLD') ||
        attraction.distanceText.toLowerCase().includes('gold coast') ||
        attraction.distanceText.toLowerCase().includes('surfers')
    );
  }

  if (isSouthAustraliaQuery(query)) {
    return mockAttractions.filter((attraction) => attraction.address.includes('SA'));
  }

  return [];
}

function preferenceOrderedCategories(preferredCategories: string[] = []) {
  return uniqueValues([
    ...preferredCategories.map(normaliseCategory),
    ...attractionCategories.map(normaliseCategory),
  ]);
}

function genericPlaceName(category: string, destination: string, index: number) {
  const names: Record<string, string[]> = {
    Beaches: ['Coastal swimming spot', 'Sunset beach walk', 'Quiet waterfront lookout'],
    Food: ['Local food market', 'Neighbourhood dining strip', 'Cafe and bakery trail'],
    Adventure: ['Outdoor adventure stop', 'Lookout walk', 'Guided activity hub'],
    Nature: ['Botanic garden walk', 'Nature reserve trail', 'Scenic parkland'],
    Shopping: ['Local shopping precinct', 'Maker market', 'Boutique arcade'],
    Museums: ['Museum and gallery stop', 'Cultural collection', 'History centre'],
    Culture: ['Cultural quarter', 'Heritage walk', 'Performing arts precinct'],
    'Family activities': ['Family activity park', 'Wildlife and play stop', 'Easy all-ages outing'],
    Nightlife: ['Evening dining lane', 'Live music corner', 'Small bar precinct'],
    Landmarks: ['City landmark lookout', 'Historic square', 'Signature photo stop'],
    'Relaxing places': ['Quiet garden escape', 'Slow afternoon spot', 'Peaceful waterfront pause'],
    'Hidden gems': ['Local hidden gem', 'Neighbourhood favourite', 'Off-path discovery'],
  };

  const options = names[category] ?? ['Local discovery'];
  return `${options[index % options.length]} in ${destination}`;
}

function generatedFallbackAttractions(
  destination: string,
  preferredCategories: string[] = [],
  minimum = MIN_FALLBACK_POOL_SIZE
) {
  const categories = preferenceOrderedCategories(preferredCategories);
  const slug = slugify(destination);

  return Array.from({ length: minimum }, (_, index): Attraction => {
    const category = categories[index % categories.length] ?? 'Things to do';
    const rating = 4.2 + ((index % 6) * 0.1);

    return {
      id: `fallback-${slug}-${index + 1}-${slugify(category)}`,
      name: genericPlaceName(category, destination, index),
      category,
      description: `A ${category.toLowerCase()} stop matched to ${destination}, useful for shaping a first-pass travel plan around the style you like.`,
      imageUrl: fallbackTravelImage(category),
      rating: Number(rating.toFixed(1)),
      reviewCount: 180 + index * 37,
      address: `${destination} area`,
      latitude: 0,
      longitude: 0,
      distanceText: `Near ${destination}`,
      openingHours: 'Check local opening hours',
      estimatedCost: category === 'Food' || category === 'Nightlife' ? '$20-$60' : 'Varies',
      estimatedTime: category === 'Family activities' || category === 'Adventure' ? '2-3 hours' : '1-2 hours',
      bestTimeToVisit: category === 'Nightlife' ? 'Evening' : 'Late morning',
      reviewSummary: `Suggested because it fits ${destination} and common ${category.toLowerCase()} travel plans.`,
      source: 'mock',
    };
  });
}

function fallbackAttractionsForDestination(
  destination: string,
  preferredCategories: string[] = [],
  minimum = MIN_FALLBACK_POOL_SIZE
): Attraction[] {
  const localMatches = matchingMockAttractions(destination);
  const generated = generatedFallbackAttractions(destination, preferredCategories, minimum);
  return mergeAttractionBatches(localMatches, generated).slice(0, minimum);
}

function mergeAttractionBatches(primary: Attraction[], fallback: Attraction[]) {
  const seen = new Set<string>();
  return [...primary, ...fallback].filter((attraction) => {
    if (seen.has(attraction.id)) return false;
    seen.add(attraction.id);
    return true;
  });
}

async function enrichTripadvisorPlaces(attractions: Attraction[]) {
  return Promise.all(
    attractions.map(async (attraction) => {
      if (!attraction.tripadvisorLocationId) return attraction;

      try {
        const [details, photos] = await Promise.all([
          getTripadvisorLocationDetails(attraction.tripadvisorLocationId),
          getTripadvisorLocationPhotos(attraction.tripadvisorLocationId),
        ]);
        return {
          ...attraction,
          ...(details ?? {}),
          imageUrl: photos[0] ?? details?.imageUrl ?? attraction.imageUrl,
        };
      } catch {
        return attraction;
      }
    })
  );
}

export function getInstantAttractionsForDestination(
  destination: string,
  offset = 0,
  limit = FEED_BATCH_SIZE,
  preferredCategories: string[] = []
): Attraction[] {
  const key = cacheKey(destination, preferredCategories);
  const cached = attractionCache.get(key);
  const pool = cached ?? fallbackAttractionsForDestination(destination, preferredCategories, offset + limit + FEED_BATCH_SIZE);
  return pool.slice(offset, offset + limit);
}

export async function getAttractionsForDestination(
  destination: string,
  offset = 0,
  limit = FEED_BATCH_SIZE,
  preferredCategories: string[] = []
): Promise<Attraction[]> {
  const key = cacheKey(destination, preferredCategories);
  if (!destination.trim()) return [];

  const cached = attractionCache.get(key);
  if (cached && cached.length >= offset + limit) {
    return cached.slice(offset, offset + limit);
  }

  const fallback = fallbackAttractionsForDestination(
    destination,
    preferredCategories,
    Math.max(MIN_FALLBACK_POOL_SIZE, offset + limit + FEED_BATCH_SIZE)
  );

  try {
    const resolvedDestination = await resolveDestinationWithLocationIq(destination);
    const tripadvisorAttractions = await searchTripadvisorLocations(
      resolvedDestination?.formattedAddress ?? destination,
      'attractions',
      resolvedDestination
        ? {
            latitude: resolvedDestination.latitude,
            longitude: resolvedDestination.longitude,
            radiusKm: 40,
          }
        : undefined
    );
    const attractions = mergeAttractionBatches(await enrichTripadvisorPlaces(tripadvisorAttractions), fallback);
    attractionCache.set(key, attractions);
    return attractions.slice(offset, offset + limit);
  } catch {
    attractionCache.set(key, fallback);
    return fallback.slice(offset, offset + limit);
  }
}

export async function getFriendTravelRecommendations(): Promise<FriendTravel[]> {
  return [];
}

<<<<<<< Updated upstream
// This file is intentionally thin so real data sources can replace the mock layer later.
// A production app should call a backend that normalises Tripadvisor, LocationIQ and app data.
=======
// Keep provider wiring here so Tripadvisor, Google Places and account data stay normalised for the UI.
>>>>>>> Stashed changes
