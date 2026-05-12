import AsyncStorage from '@react-native-async-storage/async-storage';
import { mockUsers } from '../data/mockUsers';
import { LoginInput, MockAccount, SignUpInput, User } from '../types/user';
import { createDefaultPreferences } from './userPreferences';
import { clearSession, saveSession } from './storage';

const MOCK_ACCOUNTS_KEY = 'travio.mockAccounts';

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePassword(password: string) {
  return password.length >= 8;
}

function normaliseEmail(email: string) {
  return email.trim().toLowerCase();
}

async function getStoredAccounts() {
  const raw = await AsyncStorage.getItem(MOCK_ACCOUNTS_KEY);
  if (!raw) return [];

  try {
    return JSON.parse(raw) as MockAccount[];
  } catch {
    return [];
  }
}

async function setStoredAccounts(accounts: MockAccount[]) {
  // Mock-only credential persistence. Replace this with Supabase Auth before production.
  await AsyncStorage.setItem(MOCK_ACCOUNTS_KEY, JSON.stringify(accounts));
}

async function getAllAccounts() {
  return [...mockUsers, ...(await getStoredAccounts())];
}

export async function signUpWithEmail(input: SignUpInput): Promise<User> {
  const email = normaliseEmail(input.email);

  if (!input.name.trim()) {
    throw new Error('Please enter your full name.');
  }
  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!validatePassword(input.password)) {
    throw new Error('Password must be at least 8 characters.');
  }
  if (input.password !== input.confirmPassword) {
    throw new Error('Passwords do not match.');
  }

  const accounts = await getAllAccounts();
  const exists = accounts.some((account) => normaliseEmail(account.user.email) === email);
  if (exists) {
    throw new Error('An account already exists with this email.');
  }

  const user: User = {
    id: `user-${Date.now()}`,
    name: input.name.trim(),
    email,
    isPremium: false,
    savedAttractions: [],
    friends: ['friend-mum', 'friend-joe', 'friend-ella'],
    preferences: createDefaultPreferences(),
  };

  const storedAccounts = await getStoredAccounts();
  await setStoredAccounts([...storedAccounts, { user, password: input.password, homeCity: input.homeCity }]);
  await saveSession(user);
  return user;
}

export async function loginWithEmail(input: LoginInput): Promise<User> {
  const email = normaliseEmail(input.email);

  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!input.password) {
    throw new Error('Please enter your password.');
  }

  const accounts = await getAllAccounts();
  const account = accounts.find((item) => normaliseEmail(item.user.email) === email);

  if (!account || account.password !== input.password) {
    throw new Error('Invalid email or password.');
  }

  await saveSession(account.user);
  return account.user;
}

export async function updateStoredUser(user: User) {
  await saveSession(user);

  const accounts = await getStoredAccounts();
  const updated = accounts.map((account) =>
    normaliseEmail(account.user.email) === normaliseEmail(user.email) ? { ...account, user } : account
  );
  await setStoredAccounts(updated);
}

export async function requestPasswordReset(email: string) {
  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }

  return 'If an account exists, password reset instructions will be sent.';
}

export async function logoutUser() {
  await clearSession();
}

// Future Supabase Auth:
// 1. Create a Supabase client with the public anon key only.
// 2. Replace loginWithEmail/signUpWithEmail with supabase.auth.signInWithPassword/signUp.
// 3. Keep service role keys and third-party API keys inside backend/serverless functions.
