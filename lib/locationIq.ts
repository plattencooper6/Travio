declare const process: {
  env?: {
    LOCATIONIQ_API_KEY?: string;
    EXPO_PUBLIC_LOCATIONIQ_API_KEY?: string;
  };
};

export type ResolvedDestination = {
  input: string;
  formattedAddress: string;
  placeId: string;
  latitude: number;
  longitude: number;
};

export type LocationIqCoordinates = {
  lat: number;
  lng: number;
};

export type LocationIqRoute = {
  distanceMeters: number;
  durationSeconds: number;
  geometry: LocationIqCoordinates[];
};

export type LocationIqPlace = {
  id: string;
  name: string;
  category: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceMeters?: number;
};

type LocationIqAddress = {
  name?: string;
  attraction?: string;
  road?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state?: string;
  country?: string;
};

type LocationIqGeocodeResult = {
  place_id?: string | number;
  lat?: string;
  lon?: string;
  display_name?: string;
  class?: string;
  type?: string;
  tag_type?: string;
  name?: string;
  distance?: number;
  address?: LocationIqAddress;
};

type LocationIqRouteResponse = {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: {
      type?: string;
      coordinates?: Array<[number, number]>;
    };
  }>;
  trips?: Array<{
    distance?: number;
    duration?: number;
    geometry?: {
      type?: string;
      coordinates?: Array<[number, number]>;
    };
  }>;
  waypoints?: Array<{
    waypoint_index?: number;
  }>;
};

type LocationIqRouteResult = NonNullable<LocationIqRouteResponse['routes']>[number];

const LOCATIONIQ_BASE_URL = 'https://us1.locationiq.com/v1';
const LOCATIONIQ_TILE_THEME = 'streets';
const geocodeCache = new Map<string, ResolvedDestination | null>();
const reverseGeocodeCache = new Map<string, string | null>();

export function getLocationIqApiKey() {
  if (typeof process === 'undefined') return undefined;
  return (process.env?.LOCATIONIQ_API_KEY || process.env?.EXPO_PUBLIC_LOCATIONIQ_API_KEY)?.trim();
}

export function hasLocationIqApiKey() {
  return Boolean(getLocationIqApiKey());
}

export function buildLocationIqTileUrl(z: number, x: number, y: number) {
  const apiKey = getLocationIqApiKey();
  if (!apiKey) return null;
  const subdomain = ['a', 'b', 'c'][Math.abs(x + y) % 3];
  return `https://${subdomain}-tiles.locationiq.com/v3/${LOCATIONIQ_TILE_THEME}/r/${z}/${x}/${y}.png?key=${encodeURIComponent(apiKey)}`;
}

export async function resolveDestinationWithLocationIq(destination: string) {
  const cleanDestination = destination.trim();
  const cacheKey = cleanDestination.toLowerCase();
  const apiKey = getLocationIqApiKey();

  if (!cleanDestination || !apiKey) return null;
  if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey) ?? null;

  try {
    const url = locationIqUrl('/search');
    url.searchParams.set('q', cleanDestination);
    url.searchParams.set('format', 'json');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('normalizeaddress', '1');

    const payload = (await fetchLocationIq(url)) as LocationIqGeocodeResult[];
    const match = payload[0];
    const latitude = Number(match?.lat);
    const longitude = Number(match?.lon);

    if (!match?.place_id || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      geocodeCache.set(cacheKey, null);
      return null;
    }

    const resolved: ResolvedDestination = {
      input: cleanDestination,
      formattedAddress: match.display_name ?? cleanDestination,
      placeId: String(match.place_id),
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

export async function reverseGeocodeWithLocationIq(coordinates: LocationIqCoordinates) {
  const cacheKey = `${coordinates.lat.toFixed(5)},${coordinates.lng.toFixed(5)}`;
  const apiKey = getLocationIqApiKey();

  if (!apiKey) return null;
  if (reverseGeocodeCache.has(cacheKey)) return reverseGeocodeCache.get(cacheKey) ?? null;

  try {
    const url = locationIqUrl('/reverse');
    url.searchParams.set('lat', String(coordinates.lat));
    url.searchParams.set('lon', String(coordinates.lng));
    url.searchParams.set('format', 'json');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('normalizeaddress', '1');

    const payload = (await fetchLocationIq(url)) as LocationIqGeocodeResult;
    const label = formatLocality(payload.address) ?? payload.display_name ?? null;
    reverseGeocodeCache.set(cacheKey, label);
    return label;
  } catch {
    reverseGeocodeCache.set(cacheKey, null);
    return null;
  }
}

export async function getLocationIqDirections(stops: LocationIqCoordinates[], mode: 'driving' | 'walking' = 'driving') {
  if (stops.length < 2 || !getLocationIqApiKey()) return null;

  try {
    const url = locationIqUrl(`/directions/${mode}/${formatRoutingCoordinates(stops)}`);
    url.searchParams.set('geometries', 'geojson');
    url.searchParams.set('overview', 'full');
    url.searchParams.set('steps', 'false');

    const payload = (await fetchLocationIq(url)) as LocationIqRouteResponse;
    return routeFromPayload(payload.routes?.[0]);
  } catch {
    return null;
  }
}

export async function optimizeRouteWithLocationIq<T extends { coordinates: LocationIqCoordinates }>(stops: T[]) {
  if (stops.length < 3 || !getLocationIqApiKey()) return null;

  try {
    const url = locationIqUrl(`/optimize/driving/${formatRoutingCoordinates(stops.map((stop) => stop.coordinates))}`);
    url.searchParams.set('roundtrip', 'false');
    url.searchParams.set('source', 'first');
    url.searchParams.set('destination', 'last');
    url.searchParams.set('geometries', 'geojson');
    url.searchParams.set('overview', 'full');

    const payload = (await fetchLocationIq(url)) as LocationIqRouteResponse;
    const ordered = (payload.waypoints ?? [])
      .map((waypoint, originalIndex) => ({ originalIndex, order: waypoint.waypoint_index }))
      .filter((waypoint): waypoint is { originalIndex: number; order: number } => Number.isFinite(waypoint.order))
      .sort((first, second) => first.order - second.order)
      .map((waypoint) => stops[waypoint.originalIndex])
      .filter((stop): stop is T => Boolean(stop));

    return ordered.length === stops.length ? ordered : null;
  } catch {
    return null;
  }
}

export async function searchNearbyPlacesWithLocationIq(
  latitude: number,
  longitude: number,
  tag = 'tourism',
  radiusMeters = 5000
) {
  if (!getLocationIqApiKey()) return [];

  try {
    const url = locationIqUrl('/nearby');
    url.searchParams.set('lat', String(latitude));
    url.searchParams.set('lon', String(longitude));
    url.searchParams.set('tag', tag);
    url.searchParams.set('radius', String(Math.min(Math.max(radiusMeters, 1), 30000)));
    url.searchParams.set('format', 'json');

    const payload = (await fetchLocationIq(url)) as LocationIqGeocodeResult[];
    return payload.map(toLocationIqPlace).filter((place): place is LocationIqPlace => Boolean(place));
  } catch {
    return [];
  }
}

function locationIqUrl(path: string) {
  const apiKey = getLocationIqApiKey();
  const url = new URL(`${LOCATIONIQ_BASE_URL}${path}`);
  if (apiKey) url.searchParams.set('key', apiKey);
  return url;
}

async function fetchLocationIq(url: URL) {
  const response = await fetch(url.toString(), { headers: { accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`LocationIQ request failed with ${response.status}`);
  }
  return response.json();
}

function routeFromPayload(route: LocationIqRouteResult | undefined) {
  const distanceMeters = Number(route?.distance);
  const durationSeconds = Number(route?.duration);
  const geometry = (route?.geometry?.coordinates ?? [])
    .map(([lng, lat]) => ({ lat: Number(lat), lng: Number(lng) }))
    .filter((coordinate) => Number.isFinite(coordinate.lat) && Number.isFinite(coordinate.lng));

  if (!Number.isFinite(distanceMeters) || !Number.isFinite(durationSeconds)) return null;

  return {
    distanceMeters,
    durationSeconds,
    geometry,
  };
}

function toLocationIqPlace(result: LocationIqGeocodeResult): LocationIqPlace | null {
  const latitude = Number(result.lat);
  const longitude = Number(result.lon);
  const id = result.place_id ? String(result.place_id) : undefined;

  if (!id || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  return {
    id,
    name: result.name || result.address?.name || result.display_name?.split(',')[0] || 'Nearby place',
    category: result.tag_type || result.type || result.class || 'Place',
    address: result.display_name || formatLocality(result.address) || 'Nearby area',
    latitude,
    longitude,
    distanceMeters: Number.isFinite(result.distance) ? result.distance : undefined,
  };
}

function formatRoutingCoordinates(stops: LocationIqCoordinates[]) {
  return stops.map((stop) => `${stop.lng},${stop.lat}`).join(';');
}

function formatLocality(address?: LocationIqAddress) {
  if (!address) return null;
  const locality = address.city || address.town || address.village || address.suburb || address.county || address.name || address.attraction;
  const region = address.state;
  const country = address.country;
  const parts = [locality, region && region !== locality ? region : undefined, !region ? country : undefined].filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}
