import { MockAccount } from '../types/user';
import { createDefaultPreferences } from '../lib/userPreferences';

export const mockUsers: MockAccount[] = [
  {
    password: 'Password123',
    homeCity: 'Adelaide',
    user: {
      id: 'demo-user',
      name: 'Alex Traveller',
      email: 'demo@travio.app',
      emailConfirmed: true,
      isPremium: false,
      savedAttractions: [],
      friends: ['friend-mum', 'friend-joe', 'friend-ella'],
      preferences: {
        ...createDefaultPreferences(),
        favouriteCategories: ['Nature', 'Food', 'Beaches'],
        preferredActivityTypes: ['Nature', 'Food', 'Hidden gems'],
      },
    },
  },
];
