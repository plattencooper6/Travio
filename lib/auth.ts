import { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { LoginInput, SignUpInput, SignUpResult, User, VerifyOtpInput } from '../types/user';
import { createDefaultPreferences } from './userPreferences';
import { assertSupabaseConfigured, supabase } from './supabase';

const DEFAULT_FRIEND_IDS: string[] = [];

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function normaliseEmail(email: string) {
  return email.trim().toLowerCase();
}

function cleanName(name: string) {
  return name.trim().replace(/\s+/g, ' ');
}

function cleanAuthError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  const lower = message.toLowerCase();

  if (lower.includes('token has expired') || lower.includes('expired')) {
    return 'That code has expired. Request a new code and try again.';
  }

  if (lower.includes('invalid token') || lower.includes('invalid otp') || lower.includes('otp')) {
    return 'That code is not correct. Check the 6 digits and try again.';
  }

  if (lower.includes('rate limit') || lower.includes('too many') || lower.includes('for security purposes')) {
    return 'Too many code requests. Please wait a moment before trying again.';
  }

  if (lower.includes('email address not authorized')) {
    return 'Supabase is not allowed to email this address yet. Configure custom SMTP for real users.';
  }

  if (lower.includes('signup is disabled')) {
    return 'New account creation is disabled in Supabase Auth.';
  }

  return message || fallback;
}

function assertOtpRequestInput(input: SignUpInput | LoginInput) {
  const email = normaliseEmail(input.email);
  const name = cleanName(input.name);

  if (!name) {
    throw new Error('Please enter your name.');
  }
  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }

  return { email, name };
}

function assertOtpCode(input: VerifyOtpInput) {
  const email = normaliseEmail(input.email);
  const code = input.code.replace(/\D/g, '').slice(0, 6);

  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!code) {
    throw new Error('Enter the 6-digit code from your email.');
  }
  if (code.length !== 6) {
    throw new Error('The code must be exactly 6 digits.');
  }

  return { email, code };
}

function fallbackNameForUser(user: SupabaseUser) {
  const metadataName = user.user_metadata?.name;
  if (typeof metadataName === 'string' && cleanName(metadataName)) {
    return cleanName(metadataName);
  }

  return user.email?.split('@')[0] ?? 'Traveller';
}

async function ensureProfile(authUser: SupabaseUser) {
  const email = authUser.email ?? '';
  const fallbackName = fallbackNameForUser(authUser);

  const { data, error } = await supabase
    .from('TravioTable1')
    .select('id,name,email,created_at,premium_status')
    .eq('id', authUser.id)
    .maybeSingle();

  if (error) {
    throw new Error('Could not load your Travio profile. Please try again.');
  }

  if (data) {
    return data;
  }

  const { data: createdProfile, error: createError } = await supabase
    .from('TravioTable1')
    .insert({
      id: authUser.id,
      name: fallbackName,
      email,
      premium_status: false,
    })
    .select('id,name,email,created_at,premium_status')
    .single();

  if (createError) {
    throw new Error('Could not create your Travio profile. Please try again.');
  }

  return createdProfile;
}

export async function userFromSession(session: Session): Promise<User> {
  const authUser = session.user;
  const profile = await ensureProfile(authUser);

  return {
    id: authUser.id,
    name: profile.name,
    email: profile.email || authUser.email || '',
    emailConfirmed: true,
    isPremium: Boolean(profile.premium_status),
    savedAttractions: [],
    friends: DEFAULT_FRIEND_IDS,
    preferences: createDefaultPreferences(),
  };
}

export async function sendEmailOtp(input: SignUpInput | LoginInput): Promise<SignUpResult> {
  assertSupabaseConfigured();
  const { email, name } = assertOtpRequestInput(input);

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      data: { name },
    },
  });

  if (error) {
    throw new Error(cleanAuthError(error, 'Could not send your Travio code.'));
  }

  return { email, name };
}

export async function signUpWithEmail(input: SignUpInput): Promise<SignUpResult> {
  return sendEmailOtp(input);
}

export async function loginWithEmail(input: LoginInput): Promise<SignUpResult> {
  return sendEmailOtp(input);
}

export async function verifyEmailOtp(input: VerifyOtpInput): Promise<User> {
  assertSupabaseConfigured();
  const { email, code } = assertOtpCode(input);

  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token: code,
    type: 'email',
  });

  if (error || !data.session) {
    throw new Error(cleanAuthError(error, 'Could not verify your code.'));
  }

  return userFromSession(data.session);
}

export async function refreshCurrentUser() {
  assertSupabaseConfigured();
  const { data: sessionData } = await supabase.auth.getSession();
  const currentSession = sessionData.session;

  if (!currentSession) {
    return null;
  }

  const { data, error } = await supabase.auth.refreshSession();
  if (error && !currentSession) {
    throw new Error(cleanAuthError(error, 'Could not refresh session.'));
  }

  return userFromSession(data.session ?? currentSession);
}

export async function updateProfileFromUser(user: User) {
  assertSupabaseConfigured();
  const nextName = cleanName(user.name) || 'Traveller';

  const { error } = await supabase.from('TravioTable1').update({ name: nextName }).eq('id', user.id);

  if (error) {
    throw new Error('Could not save your profile changes.');
  }
}

export async function logoutUser() {
  assertSupabaseConfigured();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error(cleanAuthError(error, 'Could not log out.'));
  }
}
