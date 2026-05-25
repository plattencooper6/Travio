import { Json } from '../types/database';
import { isSupabaseConfigured, supabase } from './supabase';

type StateTableName = 'travio_app_state';

const DEFAULT_STATE_TABLE: StateTableName = 'travio_app_state';
const REMOTE_READ_TIMEOUT_MS = 1400;

function getStateTable(): StateTableName {
  const configuredTable = process.env?.EXPO_PUBLIC_SUPABASE_STATE_TABLE?.trim();
  return configuredTable && configuredTable !== 'TravioTable1' ? (configuredTable as StateTableName) : DEFAULT_STATE_TABLE;
}

async function withReadTimeout<T>(request: Promise<T>, fallback: T) {
  return Promise.race([
    request,
    new Promise<T>((resolve) => {
      setTimeout(() => resolve(fallback), REMOTE_READ_TIMEOUT_MS);
    }),
  ]);
}

export function isSupabaseRestConfigured() {
  return isSupabaseConfigured();
}

export async function getRemoteState<T>(key: string, userId?: string): Promise<T | undefined> {
  if (!isSupabaseConfigured() || !userId) return undefined;

  try {
    const data = await withReadTimeout(
      Promise.resolve(
        supabase
          .from(getStateTable())
          .select('value')
          .eq('user_id', userId)
          .eq('key', key)
          .maybeSingle()
      ).then(({ data: row, error }) => {
          if (error) return undefined;
          return row?.value as T | undefined;
        }),
      undefined
    );

    return data;
  } catch {
    return undefined;
  }
}

export async function saveRemoteState(key: string, value: unknown, userId?: string) {
  if (!isSupabaseConfigured() || !userId) return false;

  try {
    const { error } = await supabase.from(getStateTable()).upsert(
      {
        user_id: userId,
        key,
        value: value as Json,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,key' }
    );

    return !error;
  } catch {
    return false;
  }
}

export async function deleteRemoteState(key: string, userId?: string) {
  if (!isSupabaseConfigured() || !userId) return false;

  try {
    const { error } = await supabase
      .from(getStateTable())
      .delete()
      .eq('user_id', userId)
      .eq('key', key);

    return !error;
  } catch {
    return false;
  }
}
