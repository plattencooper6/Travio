import { Attraction } from '../types/attraction';
import { BudgetPreference, TravelPace, UserPreferences } from '../types/preferences';

export const travelInterests = [
  'Beaches',
  'Food',
  'Adventure',
  'Nature',
  'Shopping',
  'Museums',
  'Culture',
  'Family activities',
  'Nightlife',
  'Landmarks',
  'Relaxing places',
  'Hidden gems',
];

export const tripTypes = ['Relaxing', 'Adventure', 'Family', 'Food', 'Culture', 'Luxury', 'Budget'];

export const activityTypes = ['Beaches', 'Nature', 'Museums', 'Shopping', 'Food', 'Landmarks', 'Hidden gems'];

const categoryMap: Record<string, string> = {
  beach: 'Beaches',
  beaches: 'Beaches',
  food: 'Food',
  restaurant: 'Food',
  cafe: 'Food',
  adventure: 'Adventure',
  nature: 'Nature',
  shopping: 'Shopping',
  museum: 'Museums',
  museums: 'Museums',
  culture: 'Culture',
  family: 'Family activities',
  'family activities': 'Family activities',
  nightlife: 'Nightlife',
  landmark: 'Landmarks',
  landmarks: 'Landmarks',
  relaxing: 'Relaxing places',
  'relaxing places': 'Relaxing places',
  'hidden gems': 'Hidden gems',
};

export function normaliseCategory(category: string) {
  return categoryMap[category.trim().toLowerCase()] ?? category;
}

export function createDefaultPreferences(): UserPreferences {
  return {
    favouriteCategories: [],
    skippedCategories: [],
    savedCategories: [],
    preferredTravelPace: 'normal',
    budgetPreference: 'moderate',
    preferredActivityTypes: [],
    viewedAttractionIds: [],
    skippedAttractionIds: [],
    savedAttractionIds: [],
    destinationSearches: [],
  };
}

export function uniqueValues(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

export function buildPreferencesFromProfile(input: {
  tripType: string[];
  activities: string[];
  pace: TravelPace;
  budget: BudgetPreference;
}) {
  const tripMapped = input.tripType.map((type) => {
    if (type === 'Relaxing') return 'Relaxing places';
    if (type === 'Family') return 'Family activities';
    if (type === 'Luxury') return 'Culture';
    if (type === 'Budget') return 'Hidden gems';
    return normaliseCategory(type);
  });

  return {
    ...createDefaultPreferences(),
    favouriteCategories: uniqueValues([...tripMapped, ...input.activities.map(normaliseCategory)]),
    preferredTravelPace: input.pace,
    budgetPreference: input.budget,
    preferredActivityTypes: uniqueValues(input.activities.map(normaliseCategory)),
  };
}

export type InteractionKind = 'viewed' | 'saved' | 'skipped' | 'added_to_itinerary' | 'removed';

function addUnique(list: string[], value: string) {
  return list.includes(value) ? list : [...list, value];
}

function removeValue(list: string[], value: string) {
  return list.filter((item) => item !== value);
}

export function recordAttractionInteraction(
  preferences: UserPreferences,
  attraction: Attraction,
  kind: InteractionKind
): UserPreferences {
  const category = normaliseCategory(attraction.category);

  if (kind === 'viewed') {
    return {
      ...preferences,
      viewedAttractionIds: addUnique(preferences.viewedAttractionIds, attraction.id),
    };
  }

  if (kind === 'saved' || kind === 'added_to_itinerary') {
    return {
      ...preferences,
      savedCategories: [...preferences.savedCategories, category],
      skippedCategories: removeValue(preferences.skippedCategories, category),
      savedAttractionIds: addUnique(preferences.savedAttractionIds, attraction.id),
      skippedAttractionIds: removeValue(preferences.skippedAttractionIds, attraction.id),
      viewedAttractionIds: addUnique(preferences.viewedAttractionIds, attraction.id),
    };
  }

  if (kind === 'skipped') {
    return {
      ...preferences,
      skippedCategories: [...preferences.skippedCategories, category],
      skippedAttractionIds: addUnique(preferences.skippedAttractionIds, attraction.id),
      viewedAttractionIds: addUnique(preferences.viewedAttractionIds, attraction.id),
    };
  }

  return {
    ...preferences,
    savedAttractionIds: removeValue(preferences.savedAttractionIds, attraction.id),
    skippedCategories: [...preferences.skippedCategories, category],
  };
}

export function recordDestinationSearch(preferences: UserPreferences, destination: string): UserPreferences {
  return {
    ...preferences,
    destinationSearches: addUnique(preferences.destinationSearches, destination.trim()),
  };
}

export function resetPreferencesWithInterests(interests: string[], existing?: UserPreferences): UserPreferences {
  return {
    ...createDefaultPreferences(),
    favouriteCategories: uniqueValues(interests.map(normaliseCategory)),
    preferredTravelPace: existing?.preferredTravelPace ?? 'normal',
    budgetPreference: existing?.budgetPreference ?? 'moderate',
    preferredActivityTypes: uniqueValues(interests.map(normaliseCategory)),
  };
}
