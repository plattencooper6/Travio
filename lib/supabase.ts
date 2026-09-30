import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Database } from '../types/database';

const legacyRestUrl = process.env?.EXPO_PUBLIC_SUPABASE_REST_URL?.trim().replace(/\/rest\/v1\/?$/, '');
const supabaseUrl = process.env?.EXPO_PUBLIC_SUPABASE_URL?.trim() || legacyRestUrl;
const supabaseAnonKey =
  process.env?.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env?.EXPO_PUBLIC_SUPABASE_API_KEY?.trim() ||
  process.env?.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

export const supabaseConfigError =
  !supabaseUrl || !supabaseAnonKey
    ? 'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Add them to .env.local for local builds, or to the Codemagic environment before building an IPA.'
    : null;

export function assertSupabaseConfigured() {
  if (supabaseConfigError) {
    throw new Error(supabaseConfigError);
  }
}

export function isSupabaseConfigured() {
  return !supabaseConfigError;
}

export const supabase = createClient<Database>(
  supabaseUrl ?? 'https://missing-project.supabase.co',
  supabaseAnonKey ?? 'missing-anon-key',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
