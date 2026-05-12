export type TravelPace = 'relaxed' | 'normal' | 'packed';

export type BudgetPreference = 'free' | 'cheap' | 'moderate' | 'premium';

export type UserPreferences = {
  favouriteCategories: string[];
  skippedCategories: string[];
  savedCategories: string[];
  preferredTravelPace: TravelPace;
  budgetPreference: BudgetPreference;
  preferredActivityTypes: string[];
  viewedAttractionIds: string[];
  skippedAttractionIds: string[];
  savedAttractionIds: string[];
  destinationSearches: string[];
};
