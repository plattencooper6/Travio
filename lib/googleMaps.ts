declare const process: {
  env?: {
    EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?: string;
  };
};

export type ResolvedDestination = {
  input: string;
  formattedAddress: string;
  placeId: string;
  latitude: number;
  longitude: number;
};

type GoogleGeocodeResponse = {
  status?: string;
  results?: Array<{
    formatted_address?: string;
    place_id?: string;
    geometry?: {
      location?: {
        lat?: number;
        lng?: number;
      };
    };
  }>;
};

const geocodeCache = new Map<string, ResolvedDestination | null>();

function getGoogleMapsApiKey() {
  return typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() : undefined;
}

export function hasGoogleMapsApiKey() {
  return Boolean(getGoogleMapsApiKey());
}

export async function resolveDestinationWithGoogleMaps(destination: string) {
  const cleanDestination = destination.trim();
  const cacheKey = cleanDestination.toLowerCase();
  const apiKey = getGoogleMapsApiKey();

  if (!cleanDestination || !apiKey) return null;
  if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey) ?? null;

  try {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    url.searchParams.set('address', cleanDestination);
    url.searchParams.set('language', 'en');
    url.searchParams.set('key', apiKey);

    const response = await fetch(url.toString());
    if (!response.ok) {
      geocodeCache.set(cacheKey, null);
      return null;
    }

    const payload = (await response.json()) as GoogleGeocodeResponse;
    const match = payload.status === 'OK' ? payload.results?.[0] : undefined;
    const latitude = Number(match?.geometry?.location?.lat);
    const longitude = Number(match?.geometry?.location?.lng);

    if (!match?.place_id || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      geocodeCache.set(cacheKey, null);
      return null;
    }

    const resolved: ResolvedDestination = {
      input: cleanDestination,
      formattedAddress: match.formatted_address ?? cleanDestination,
      placeId: match.place_id,
      latitude,
      longitude,
    };

    geocodeCache.set(cacheKey, resolved);
    return resolved;
  } catch {
    geocodeCache.set(cacheKey, null);
    return null;
  }
}
