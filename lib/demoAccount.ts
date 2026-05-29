import { User } from '../types/user';
import { createDefaultPreferences } from './userPreferences';

export const DEMO_USER_ID = 'demo-travio-user';

export function isDemoUserId(userId?: string) {
  return userId === DEMO_USER_ID;
}

export function createDemoUser(): User {
  return {
    id: DEMO_USER_ID,
    name: 'Travio Demo',
    email: 'demo@travio.local',
    emailConfirmed: true,
    isPremium: true,
    savedAttractions: [],
    friends: ['Mia', 'Noah', 'Ava'],
    preferences: {
      ...createDefaultPreferences(),
      favouriteCategories: ['Food', 'Nature', 'Hidden gems'],
      preferredActivityTypes: ['Food', 'Nature', 'Landmarks'],
      destinationSearches: ['Adelaide'],
    },
  };
}
