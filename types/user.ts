import { UserPreferences } from './preferences';

export type User = {
  id: string;
  name: string;
  email: string;
  emailConfirmed: boolean;
  isPremium: boolean;
  savedAttractions: string[];
  friends: string[];
  preferences: UserPreferences;
};

export type MockAccount = {
  user: User;
  password: string;
  homeCity?: string;
};

export type SignUpInput = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  homeCity?: string;
};

export type LoginInput = {
  email: string;
  password: string;
};
