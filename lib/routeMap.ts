import { Attraction } from '../types/attraction';

export type RouteCoordinates = {
  lat: number;
  lng: number;
};

export type RouteMapStop = {
  id: string;
  title: string;
  type: string;
  description: string;
  coordinates: RouteCoordinates;
  routeIndex: number;
  routeStopNumber: number;
  routeTotal: number;
};

export type TransportMode = 'driving' | 'walking' | 'transit';

const googleMapsStopLimit = 10;

export function buildRouteStops(attractions: Attraction[], optimiseRoute: boolean) {
  const stops = attractions.map(toRouteStop).filter((stop): stop is Omit<RouteMapStop, 'routeIndex' | 'routeStopNumber' | 'routeTotal'> =>
    Boolean(stop)
  );

  return withRoutePositions(optimiseRoute ? orderStopsByDistance(stops) : stops);
}

export function buildGoogleMapsUrl(stops: RouteMapStop[], transportMode: TransportMode) {
  if (!stops.length) {
    return 'https://www.google.com/maps';
  }

  if (stops.length === 1) {
    return `https://www.google.com/maps/search/?${toQueryString({
      api: '1',
      query: formatCoordinate(stops[0].coordinates),
    })}`;
  }

  const routeStops = stops.slice(0, googleMapsStopLimit);
  const origin = routeStops[0];
  const destination = routeStops[routeStops.length - 1];
  const waypoints = routeStops.slice(1, -1).map((stop) => formatCoordinate(stop.coordinates));
  const params: Record<string, string> = {
    api: '1',
    travelmode: normalizeTransportMode(transportMode),
    origin: formatCoordinate(origin.coordinates),
    destination: formatCoordinate(destination.coordinates),
  };

  if (waypoints.length) {
    params.waypoints = waypoints.join('|');
  }

  return `https://www.google.com/maps/dir/?${toQueryString(params)}`;
}

export function normalizeTransportMode(value: string): TransportMode {
  return value === 'walking' || value === 'transit' ? value : 'driving';
}

export function totalRouteDistance(stops: RouteMapStop[]) {
  return stops.reduce((total, stop, index) => {
    if (index === 0) {
      return total;
    }

    return total + distanceBetween(stops[index - 1].coordinates, stop.coordinates);
  }, 0);
}

export function routeStopLimit() {
  return googleMapsStopLimit;
}

function toRouteStop(attraction: Attraction): Omit<RouteMapStop, 'routeIndex' | 'routeStopNumber' | 'routeTotal'> | null {
  const coordinates = readCoordinates(attraction);

  if (!coordinates) {
    return null;
  }

  return {
    id: attraction.id,
    title: attraction.name || 'Saved stop',
    type: attraction.category || 'Stop',
    description: stopDescription(attraction),
    coordinates,
  };
}

function readCoordinates(attraction: Attraction): RouteCoordinates | null {
  const latitude = Number(attraction.latitude);
  const longitude = Number(attraction.longitude);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  if (latitude === 0 && longitude === 0) {
    return null;
  }

  return {
    lat: latitude,
    lng: longitude,
  };
}

function stopDescription(attraction: Attraction) {
  return [attraction.category || 'Experience', attraction.estimatedTime].filter(Boolean).join(', ');
}

function orderStopsByDistance<T extends { type: string; coordinates: RouteCoordinates }>(stops: T[]) {
  if (!stops.length) {
    return [];
  }

  const startIndex = stops.findIndex((stop) => stop.type === 'Stay');
  const ordered = [stops[startIndex >= 0 ? startIndex : 0]];
  const remaining = stops.filter((_, index) => index !== (startIndex >= 0 ? startIndex : 0));

  while (remaining.length) {
    const current = ordered[ordered.length - 1];
    const nearestIndex = remaining.reduce((bestIndex, stop, index) => {
      const bestDistance = distanceBetween(current.coordinates, remaining[bestIndex].coordinates);
      const nextDistance = distanceBetween(current.coordinates, stop.coordinates);
      return nextDistance < bestDistance ? index : bestIndex;
    }, 0);

    ordered.push(remaining.splice(nearestIndex, 1)[0]);
  }

  return ordered;
}

function withRoutePositions(stops: Omit<RouteMapStop, 'routeIndex' | 'routeStopNumber' | 'routeTotal'>[]): RouteMapStop[] {
  return stops.map((stop, index) => ({
    ...stop,
    routeIndex: index,
    routeStopNumber: index + 1,
    routeTotal: stops.length,
  }));
}

function distanceBetween(first: RouteCoordinates, second: RouteCoordinates) {
  const earthRadiusKm = 6371;
  const latDistance = toRadians(second.lat - first.lat);
  const lngDistance = toRadians(second.lng - first.lng);
  const firstLat = toRadians(first.lat);
  const secondLat = toRadians(second.lat);
  const a =
    Math.sin(latDistance / 2) * Math.sin(latDistance / 2) +
    Math.cos(firstLat) *
      Math.cos(secondLat) *
      Math.sin(lngDistance / 2) *
      Math.sin(lngDistance / 2);

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRadians(value: number) {
  return (Number(value) * Math.PI) / 180;
}

function formatCoordinate(coordinates: RouteCoordinates) {
  return `${coordinates.lat},${coordinates.lng}`;
}

function toQueryString(params: Record<string, string>) {
  return Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
}
