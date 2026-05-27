import 'react-native-url-polyfill/auto';

const LOCAL_BACKEND_HEALTH_TIMEOUT_MS = 700;
const LOCAL_BACKEND_HEALTH_CACHE_MS = 15_000;

type RuntimeLocation = {
  hostname?: string;
  origin?: string;
};

type HealthCacheEntry = {
  available: boolean;
  checkedAt: number;
};

const healthCache = new Map<string, HealthCacheEntry>();

function runtimeLocation() {
  return typeof globalThis !== 'undefined'
    ? (globalThis as { location?: RuntimeLocation }).location
    : undefined;
}

function runtimeOrigin() {
  return runtimeLocation()?.origin ?? 'http://localhost';
}

function isDisabledLocalUrl(value: string) {
  return /^(false|none|off)$/i.test(value.trim());
}

function isLoopbackHost(hostname: string | undefined) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';
}

function isRuntimeDevBackend(url: URL) {
  const host = runtimeLocation()?.hostname;
  return Boolean(host && url.hostname === host && url.port === '8787');
}

function withRuntimeHostForLan(url: URL) {
  const host = runtimeLocation()?.hostname;
  if (isLoopbackHost(url.hostname) && host && !isLoopbackHost(host)) {
    url.hostname = host;
  }
  return url;
}

export function normaliseOptionalLocalUrl(value: string | undefined) {
  const configured = value?.trim();
  if (!configured || isDisabledLocalUrl(configured)) return undefined;

  try {
    const url = withRuntimeHostForLan(new URL(configured, runtimeOrigin()));
    return url.toString().replace(/\/+$/, '');
  } catch {
    return configured.replace(/\/+$/, '');
  }
}

export function isLocalUrl(value: string) {
  try {
    const url = new URL(value, runtimeOrigin());
    return isLoopbackHost(url.hostname) || isRuntimeDevBackend(url);
  } catch {
    return false;
  }
}

function healthUrlFor(endpointUrl: string) {
  const url = new URL(endpointUrl, runtimeOrigin());
  url.pathname = '/health';
  url.search = '';
  url.hash = '';
  return url.toString();
}

export async function canUseOptionalLocalBackend(endpointUrl: string | undefined) {
  if (!endpointUrl) return false;
  if (!isLocalUrl(endpointUrl)) return true;

  const healthUrl = healthUrlFor(endpointUrl);
  const cached = healthCache.get(healthUrl);
  const now = Date.now();
  if (cached && now - cached.checkedAt < LOCAL_BACKEND_HEALTH_CACHE_MS) {
    return cached.available;
  }

  const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
  const timeout = controller
    ? setTimeout(() => controller.abort(), LOCAL_BACKEND_HEALTH_TIMEOUT_MS)
    : undefined;

  try {
    const response = await fetch(healthUrl, {
      method: 'GET',
      signal: controller?.signal,
    });
    const available = response.ok;
    healthCache.set(healthUrl, { available, checkedAt: now });
    return available;
  } catch {
    healthCache.set(healthUrl, { available: false, checkedAt: now });
    return false;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
