declare const process: {
  env?: {
    EXPO_PUBLIC_SUPABASE_REST_URL?: string;
    EXPO_PUBLIC_SUPABASE_API_KEY?: string;
    EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
    EXPO_PUBLIC_SUPABASE_STATE_TABLE?: string;
  };
};

const DEFAULT_SUPABASE_REST_URL = 'https://tkdlwmtmimstrgtyuzjv.supabase.co/rest/v1/';
const DEFAULT_STATE_TABLE = 'travio_app_state';
const REMOTE_READ_TIMEOUT_MS = 1400;

function getSupabaseRestUrl() {
  return process.env?.EXPO_PUBLIC_SUPABASE_REST_URL?.trim() || DEFAULT_SUPABASE_REST_URL;
}

function getSupabaseApiKey() {
  return (
    process.env?.EXPO_PUBLIC_SUPABASE_API_KEY?.trim() ||
    process.env?.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env?.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

function getStateTable() {
  return process.env?.EXPO_PUBLIC_SUPABASE_STATE_TABLE?.trim() || DEFAULT_STATE_TABLE;
}

function tableUrl() {
  const baseUrl = getSupabaseRestUrl().replace(/\/$/, '');
  return `${baseUrl}/${getStateTable()}`;
}

function headers() {
  const apiKey = getSupabaseApiKey();
  if (!apiKey) return null;

  return {
    apikey: apiKey,
    'Content-Type': 'application/json',
  };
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
  return Boolean(getSupabaseApiKey());
}

export async function getRemoteState<T>(key: string): Promise<T | undefined> {
  const requestHeaders = headers();
  if (!requestHeaders) return undefined;

  try {
    const url = new URL(tableUrl());
    url.searchParams.set('key', `eq.${key}`);
    url.searchParams.set('select', 'value');
    url.searchParams.set('limit', '1');

    const data = await withReadTimeout(
      fetch(url.toString(), {
        headers: requestHeaders,
      }).then(async (response) => {
        if (!response.ok) return undefined;
        const rows = (await response.json()) as Array<{ value?: T }>;
        return rows[0]?.value;
      }),
      undefined
    );

    return data;
  } catch {
    return undefined;
  }
}

export async function saveRemoteState(key: string, value: unknown) {
  const requestHeaders = headers();
  if (!requestHeaders) return false;

  try {
    const url = new URL(tableUrl());
    url.searchParams.set('on_conflict', 'key');

    const response = await fetch(url.toString(), {
      method: 'POST',
      headers: {
        ...requestHeaders,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
    });

    return response.ok;
  } catch {
    return false;
  }
}

export async function deleteRemoteState(key: string) {
  const requestHeaders = headers();
  if (!requestHeaders) return false;

  try {
    const url = new URL(tableUrl());
    url.searchParams.set('key', `eq.${key}`);

    const response = await fetch(url.toString(), {
      method: 'DELETE',
      headers: {
        ...requestHeaders,
        Prefer: 'return=minimal',
      },
    });

    return response.ok;
  } catch {
    return false;
  }
}
