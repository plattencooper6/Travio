import { Attraction } from '../types/attraction';
import { Platform } from 'react-native';

declare const process: {
  env?: {
    EXPO_PUBLIC_TRIPADVISOR_API_KEY?: string;
    EXPO_PUBLIC_TRIPADVISOR_PROXY_URL?: string;
  };
};

const TRIPADVISOR_BASE_URL = 'https://api.content.tripadvisor.com/api/v1';
const LOCAL_TRIPADVISOR_PROXY_PATH = '/tripadvisor';
const LOCAL_TRIPADVISOR_PROXY_PORT = '8787';
export const TRIPADVISOR_BATCH_SIZE = 10;

type TripadvisorAddress = {
  street1?: string;
  street2?: string;
  city?: string;
  state?: string;
  country?: string;
  postalcode?: string;
  address_string?: string;
};

type TripadvisorCategory = {
  name?: string;
  localized_name?: string;
};

type TripadvisorLocation = {
  location_id?: string;
  name?: string;
  address_obj?: TripadvisorAddress;
  address?: string;
  latitude?: string;
  longitude?: string;
  distance?: string;
  bearing?: string;
  web_url?: string;
  category?: TripadvisorCategory;
  subcategory?: TripadvisorCategory[];
};

type TripadvisorSearchResponse = {
  data?: TripadvisorLocation[];
};

type TripadvisorDetailsResponse = {
  location_id?: string;
  name?: string;
  description?: string;
  web_url?: string;
  address_obj?: TripadvisorAddress;
  latitude?: string;
  longitude?: string;
  rating?: string;
  num_reviews?: string;
  price_level?: string;
  category?: TripadvisorCategory;
  subcategory?: TripadvisorCategory[];
};

type TripadvisorPhotoResponse = {
  data?: Array<{
    images?: {
      original?: { url?: string };
      large?: { url?: string };
      medium?: { url?: string };
    };
  }>;
};

type TripadvisorReviewResponse = {
  data?: Array<{
    title?: string;
    text?: string;
    rating?: number;
  }>;
};

function getTripadvisorApiKey() {
  return typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_TRIPADVISOR_API_KEY?.trim() : undefined;
}

function getLocalhostProxyUrl() {
  if (Platform.OS !== 'web') return undefined;

  const host = typeof globalThis !== 'undefined'
    ? (globalThis as { location?: { hostname?: string } }).location?.hostname
    : undefined;

  if (!host || (host !== 'localhost' && host !== '127.0.0.1')) return undefined;

  return `http://${host}:${LOCAL_TRIPADVISOR_PROXY_PORT}${LOCAL_TRIPADVISOR_PROXY_PATH}`;
}

function getTripadvisorProxyUrl() {
  const configured = typeof process !== 'undefined'
    ? process.env?.EXPO_PUBLIC_TRIPADVISOR_PROXY_URL?.trim()
    : undefined;
  const proxyUrl = configured || getLocalhostProxyUrl();
  return proxyUrl ? proxyUrl.replace(/\/+$/, '') : undefined;
}

function getUrlOrigin() {
  return typeof globalThis !== 'undefined'
    ? (globalThis as { location?: { origin?: string } }).location?.origin
    : undefined;
}

function hasTripadvisorAccess() {
  return Boolean(getTripadvisorProxyUrl() || getTripadvisorApiKey());
}

function buildUrl(path: string, params: Record<string, string>) {
  const proxyUrl = getTripadvisorProxyUrl();
  const apiKey = getTripadvisorApiKey();
  const url = proxyUrl
    ? new URL(`${proxyUrl}${path}`, getUrlOrigin())
    : new URL(`${TRIPADVISOR_BASE_URL}${path}`);

  if (!proxyUrl) {
    if (!apiKey) return null;
    url.searchParams.set('key', apiKey);
  }

  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  return url.toString();
}

async function getJson<T>(path: string, params: Record<string, string>) {
  const url = buildUrl(path, params);
  if (!url) return null;

  const response = await fetch(url, {
    headers: {
      accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Tripadvisor request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

function formatAddress(address?: TripadvisorAddress, fallback?: string) {
  if (!address) return fallback ?? 'Address unavailable';
  if (address.address_string) return address.address_string;

  const parts = [address.street1, address.street2, address.city, address.state, address.country].filter(Boolean);
  return parts.length ? parts.join(', ') : fallback ?? 'Address unavailable';
}

function inferCategory(location: TripadvisorLocation | TripadvisorDetailsResponse) {
  const raw = [
    location.category?.name,
    location.category?.localized_name,
    ...(location.subcategory ?? []).flatMap((item) => [item.name, item.localized_name]),
    location.name,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (raw.includes('beach')) return 'Beaches';
  if (raw.includes('restaurant') || raw.includes('food') || raw.includes('cafe') || raw.includes('bar')) return 'Food';
  if (raw.includes('shop') || raw.includes('market')) return 'Shopping';
  if (raw.includes('museum') || raw.includes('gallery')) return 'Museums';
  if (raw.includes('park') || raw.includes('garden') || raw.includes('nature')) return 'Nature';
  if (raw.includes('nightlife') || raw.includes('club')) return 'Nightlife';
  if (raw.includes('landmark') || raw.includes('historic') || raw.includes('monument')) return 'Landmarks';
  if (raw.includes('tour') || raw.includes('adventure') || raw.includes('outdoor')) return 'Adventure';
  if (raw.includes('family') || raw.includes('zoo') || raw.includes('aquarium')) return 'Family activities';
  if (raw.includes('culture') || raw.includes('theater') || raw.includes('theatre')) return 'Culture';

  return 'Things to do';
}

function toNumber(value: string | number | undefined, fallback = 0) {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function imageForLocation(locationId: string) {
  return `https://picsum.photos/seed/tripadvisor-${encodeURIComponent(locationId)}/900/1200`;
}

function mapLocationToAttraction(location: TripadvisorLocation, destination: string): Attraction | null {
  if (!location.location_id || !location.name) return null;

  const address = formatAddress(location.address_obj, location.address);
  const distanceKm = toNumber(location.distance);
  const distance = distanceKm > 0 ? `${distanceKm.toFixed(1)} km from ${destination}` : `Near ${destination}`;

  return {
    id: `tripadvisor-${location.location_id}`,
    name: location.name,
    category: inferCategory(location),
    description: `A Tripadvisor-listed place to consider for ${destination}. Hold the card for address, source and planning details.`,
    imageUrl: imageForLocation(location.location_id),
    rating: 4.2,
    reviewCount: 0,
    address,
    latitude: toNumber(location.latitude),
    longitude: toNumber(location.longitude),
    distanceText: distance,
    openingHours: 'Check Tripadvisor for current hours',
    estimatedCost: 'Check listing',
    estimatedTime: '1-2 hours',
    bestTimeToVisit: 'Check current conditions',
    reviewSummary: 'Live Tripadvisor result. Open the source listing for reviews and current details.',
    source: 'tripadvisor',
    externalUrl: location.web_url ?? `https://www.tripadvisor.com/Search?q=${encodeURIComponent(location.name)}`,
    tripadvisorLocationId: location.location_id,
  };
}

function mapDetailsToAttraction(details: TripadvisorDetailsResponse): Partial<Attraction> {
  return {
    name: details.name,
    category: inferCategory(details),
    description: details.description,
    rating: toNumber(details.rating, 4.2),
    reviewCount: toNumber(details.num_reviews),
    address: formatAddress(details.address_obj),
    latitude: toNumber(details.latitude),
    longitude: toNumber(details.longitude),
    estimatedCost: details.price_level ?? 'Check listing',
    externalUrl: details.web_url,
  };
}

export async function searchTripadvisorLocations(query: string, category: 'attractions' = 'attractions') {
  const cleanQuery = query.trim();
  if (!cleanQuery || !hasTripadvisorAccess()) return [];

  const result = await getJson<TripadvisorSearchResponse>('/location/search', {
    searchQuery: cleanQuery,
    category,
    language: 'en',
  });

  return (result?.data ?? [])
    .slice(0, TRIPADVISOR_BATCH_SIZE)
    .map((location) => mapLocationToAttraction(location, cleanQuery))
    .filter((location): location is Attraction => Boolean(location));
}

export async function getTripadvisorLocationDetails(locationId: string): Promise<Partial<Attraction> | null> {
  const details = await getJson<TripadvisorDetailsResponse>(`/location/${locationId}/details`, {
    language: 'en',
    currency: 'USD',
  });

  return details ? mapDetailsToAttraction(details) : null;
}

export async function getTripadvisorLocationPhotos(locationId: string) {
  const photos = await getJson<TripadvisorPhotoResponse>(`/location/${locationId}/photos`, {
    language: 'en',
  });

  return (photos?.data ?? [])
    .map((photo) => photo.images?.large?.url ?? photo.images?.original?.url ?? photo.images?.medium?.url)
    .filter((url): url is string => Boolean(url));
}

export async function getTripadvisorLocationReviews(locationId: string) {
  const reviews = await getJson<TripadvisorReviewResponse>(`/location/${locationId}/reviews`, {
    language: 'en',
  });

  return reviews?.data ?? [];
}
