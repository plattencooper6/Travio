import { Attraction } from '../types/attraction';
import { FriendTravel } from '../types/friendTravel';
import { UserPreferences } from '../types/preferences';
import { normaliseCategory } from './userPreferences';

function countCategory(list: string[], category: string) {
  const normalised = normaliseCategory(category);
  return list.filter((item) => normaliseCategory(item) === normalised).length;
}

function parseDistanceKm(distanceText: string) {
  const match = distanceText.match(/([\d.]+)\s*km/i);
  return match ? Number(match[1]) : 0;
}

function friendRecommendedIds(friends: FriendTravel[]) {
  return new Set(friends.flatMap((friend) => friend.recommendedAttractions.map((attraction) => attraction.id)));
}

function isSimilarToSaved(attraction: Attraction, savedAttractions: Attraction[]) {
  const category = normaliseCategory(attraction.category);
  return savedAttractions.some((saved) => normaliseCategory(saved.category) === category && saved.id !== attraction.id);
}

function reasonForScore(score: number, attraction: Attraction, preferences: UserPreferences, saved: Attraction[]) {
  const category = normaliseCategory(attraction.category);

  if (score >= 70) return 'Recommended for you';
  if (isSimilarToSaved(attraction, saved)) return 'Because you liked similar places';
  if (preferences.favouriteCategories.map(normaliseCategory).includes(category)) return 'Based on your travel style';
  return undefined;
}

export function calculateRecommendationScore(params: {
  attraction: Attraction;
  preferences: UserPreferences;
  savedAttractions: Attraction[];
  friends?: FriendTravel[];
}) {
  const { attraction, preferences, savedAttractions, friends = [] } = params;
  const category = normaliseCategory(attraction.category);
  const favouriteCategories = preferences.favouriteCategories.map(normaliseCategory);
  const preferredActivities = preferences.preferredActivityTypes.map(normaliseCategory);
  const skippedCount = countCategory(preferences.skippedCategories, category);
  const savedCount = countCategory(preferences.savedCategories, category);
  const friendIds = friendRecommendedIds(friends);
  const distanceKm = parseDistanceKm(attraction.distanceText);

  let score = 40;

  if (favouriteCategories.includes(category)) score += 20;
  if (preferredActivities.includes(category)) score += 12;
  if (isSimilarToSaved(attraction, savedAttractions)) score += 15;
  if (attraction.rating >= 4.5) score += 10;
  if (attraction.reviewCount >= 2500) score += 5;
  if (distanceKm > 0 && distanceKm <= 5) score += 10;
  if (friendIds.has(attraction.id)) score += 20;
  if (savedCount > 0) score += Math.min(savedCount * 4, 16);
  if (skippedCount >= 2) score -= 15;
  if (distanceKm >= 18) score -= 10;
  if (preferences.skippedAttractionIds.includes(attraction.id)) score -= 20;
  if (preferences.savedAttractionIds.includes(attraction.id)) score -= 8;

  return Math.max(0, Math.min(score, 100));
}

function addVariety(attractions: Attraction[]) {
  const arranged = [...attractions];

  for (let index = 2; index < arranged.length; index += 1) {
    const current = normaliseCategory(arranged[index]?.category ?? '');
    const previous = normaliseCategory(arranged[index - 1]?.category ?? '');
    const beforePrevious = normaliseCategory(arranged[index - 2]?.category ?? '');

    if (current && current === previous && previous === beforePrevious) {
      const swapIndex = arranged.findIndex(
        (item, candidateIndex) => candidateIndex > index && normaliseCategory(item.category) !== current
      );
      if (swapIndex > -1) {
        const swap = arranged[swapIndex];
        arranged[swapIndex] = arranged[index];
        arranged[index] = swap;
      }
    }
  }

  return arranged;
}

export function rankAttractions(params: {
  attractions: Attraction[];
  preferences: UserPreferences;
  savedAttractions: Attraction[];
  friends?: FriendTravel[];
}) {
  const ranked = params.attractions
    .map((attraction) => {
      const recommendationScore = calculateRecommendationScore({ ...params, attraction });
      return {
        ...attraction,
        recommendationScore,
        recommendationReason: reasonForScore(
          recommendationScore,
          attraction,
          params.preferences,
          params.savedAttractions
        ),
      };
    })
    .sort((a, b) => (b.recommendationScore ?? 0) - (a.recommendationScore ?? 0));

  return addVariety(ranked);
}
