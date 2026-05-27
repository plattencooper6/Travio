import { Attraction } from '../types/attraction';
import { Platform } from 'react-native';
import { canUseOptionalLocalBackend, normaliseOptionalLocalUrl } from './localBackend';
import { fallbackTravelImage } from './placeImages';

declare const process: {
  env?: {
    EXPO_PUBLIC_TRIPADVISOR_API_KEY?: string;
    EXPO_PUBLIC_TRIPADVISOR_PROXY_URL?: string;
  };
};

const TRIPADVISOR_BASE_URL = 'https://api.content.tripadvisor.com/api/v1';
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

type TripadvisorLocationBias = {
  latitude: number;
  longitude: number;
  radiusKm?: number;
};

function getTripadvisorApiKey() {
  return typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_TRIPADVISOR_API_KEY?.trim() : undefined;
}

function getConfiguredTripadvisorProxyUrl() {
  return normaliseOptionalLocalUrl(typeof process !== 'undefined'
    ? process.env?.EXPO_PUBLIC_TRIPADVISOR_PROXY_URL?.trim()
    : undefined);
}

async function getTripadvisorProxyUrl() {
  const configured = getConfiguredTripadvisorProxyUrl();
  return (await canUseOptionalLocalBackend(configured)) ? configured : undefined;
}

async function hasTripadvisorAccess() {
  if (await getTripadvisorProxyUrl()) return true;
  return Platform.OS !== 'web' && Boolean(getTripadvisorApiKey());
}

async function buildUrl(path: string, params: Record<string, string>) {
  const proxyUrl = await getTripadvisorProxyUrl();
  const apiKey = getTripadvisorApiKey();

  if (!proxyUrl && Platform.OS === 'web') return null;

  const url = proxyUrl
    ? new URL(`${proxyUrl}${path}`)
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
  const url = await buildUrl(path, params);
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

function mapLocationToAttraction(location: TripadvisorLocation, destination: string): Attraction | null {
  if (!location.location_id || !location.name) return null;

  const category = inferCategory(location);
  const address = formatAddress(location.address_obj, location.address);
  const distanceKm = toNumber(location.distance);
  const distance = distanceKm > 0 ? `${distanceKm.toFixed(1)} km from ${destination}` : `Near ${destination}`;

  return {
    id: `tripadvisor-${location.location_id}`,
    name: location.name,
    category,
    description: `A Tripadvisor-listed place to consider for ${destination}. More details appear after you pause on the card.`,
    imageUrl: fallbackTravelImage(category),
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

function removeEmptyDetails(details: Partial<Attraction>) {
  return Object.fromEntries(
    Object.entries(details).filter(([, value]) => value !== undefined && value !== '')
  ) as Partial<Attraction>;
}

export async function searchTripadvisorLocations(
  query: string,
  category: 'attractions' = 'attractions',
  locationBias?: TripadvisorLocationBias
) {
  const cleanQuery = query.trim();
  if (!cleanQuery || !(await hasTripadvisorAccess())) return [];

  const params: Record<string, string> = {
    searchQuery: cleanQuery,
    category,
    language: 'en',
  };

  if (locationBias) {
    params.latLong = `${locationBias.latitude},${locationBias.longitude}`;
    params.radius = String(locationBias.radiusKm ?? 40);
    params.radiusUnit = 'km';
  }

  const result = await getJson<TripadvisorSearchResponse>('/location/search', {
    ...params,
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

  return details ? removeEmptyDetails(mapDetailsToAttraction(details)) : null;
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
