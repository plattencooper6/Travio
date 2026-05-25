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

export type SignUpInput = {
  name: string;
  email: string;
};

export type SignUpResult = {
  email: string;
  name: string;
};

export type LoginInput = {
  name: string;
  email: string;
};

export type VerifyOtpInput = {
  email: string;
  code: string;
};
