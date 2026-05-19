import { Attraction } from '../types/attraction';
import { normaliseCategory } from './userPreferences';

const imageParams = '?auto=format&fit=crop&w=900&q=82';

const fallbackImagesByCategory: Record<string, string> = {
  Beaches: `https://images.unsplash.com/photo-1507525428034-b723cf961d3e${imageParams}`,
  Food: `https://images.unsplash.com/photo-1504674900247-0877df9cc836${imageParams}`,
  Adventure: `https://images.unsplash.com/photo-1522163182402-834f871fd851${imageParams}`,
  Nature: `https://images.unsplash.com/photo-1500530855697-b586d89ba3ee${imageParams}`,
  Shopping: `https://images.unsplash.com/photo-1441986300917-64674bd600d8${imageParams}`,
  Museums: `https://images.unsplash.com/photo-1518998053901-5348d3961a04${imageParams}`,
  Culture: `https://images.unsplash.com/photo-1518005020951-eccb494ad742${imageParams}`,
  'Family activities': `https://images.unsplash.com/photo-1500534314209-a25ddb2bd429${imageParams}`,
  Nightlife: `https://images.unsplash.com/photo-1514525253161-7a46d19cd819${imageParams}`,
  Landmarks: `https://images.unsplash.com/photo-1500534314209-a25ddb2bd429${imageParams}`,
  'Relaxing places': `https://images.unsplash.com/photo-1493558103817-58b2924bce98${imageParams}`,
  'Hidden gems': `https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1${imageParams}`,
  default: `https://images.unsplash.com/photo-1500530855697-b586d89ba3ee${imageParams}`,
};

const stateNames: Record<string, string> = {
  ACT: 'Australian Capital Territory',
  NSW: 'New South Wales',
  NT: 'Northern Territory',
  QLD: 'Queensland',
  SA: 'South Australia',
  TAS: 'Tasmania',
  VIC: 'Victoria',
  WA: 'Western Australia',
};

export function fallbackTravelImage(category?: string) {
  const normalised = category ? normaliseCategory(category) : 'default';
  return fallbackImagesByCategory[normalised] ?? fallbackImagesByCategory.default;
}

export function reliableAttractionImage(attraction: Attraction) {
  return attraction.imageUrl?.trim() || fallbackTravelImage(attraction.category);
}

function expandAustralianState(value: string) {
  const match = value.trim().match(/^(.+?)\s+(ACT|NSW|NT|QLD|SA|TAS|VIC|WA)$/i);
  if (!match) return value.trim();

  const [, place, stateCode] = match;
  return `${place.trim()}, ${stateNames[stateCode.toUpperCase()] ?? stateCode.toUpperCase()}`;
}

function cleanDestination(destination?: string) {
  return destination
    ?.replace(/^current location\s*/i, '')
    .replace(/\(-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?\)/, '')
    .trim();
}

export function locationLabelForAttraction(attraction: Attraction, destination?: string) {
  const fallback = cleanDestination(destination) || 'Nearby';
  const address = attraction.address?.trim();

  if (!address || /-?\d{1,3}\.\d+/.test(address)) return fallback;

  const parts = address.split(',').map((part) => part.trim()).filter(Boolean);
  const locality = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  return expandAustralianState(locality || fallback);
}
