import { Ionicons } from '@expo/vector-icons';
import { Attraction } from '../types/attraction';
import { Itinerary } from '../types/itinerary';
import { Trip, TripItineraryDay, TripItineraryItem } from '../types/trip';
import { colours } from '../styles/theme';
import { fallbackTravelImage } from './placeImages';
import { normaliseCategory } from './userPreferences';

export type TripPassCardStop = {
  key: string;
  order: number;
  time: string;
  title: string;
  subtitle: string;
  address?: string;
  notes?: string;
  imageUrl?: string;
  icon: keyof typeof Ionicons.glyphMap;
  latitude?: number;
  longitude?: number;
};

export type TripPassCardModel = {
  id: string;
  kind: 'trip' | 'day';
  brand: 'Travio';
  title: string;
  heading: string;
  subheading: string;
  dateText: string;
  stopCountText: string;
  coverImage: string;
  stops: TripPassCardStop[];
  colours: {
    backgroundColor: string;
    foregroundColor: string;
    labelColor: string;
    accentColor: string;
    panelColor: string;
  };
  barcode: {
    message: string;
    altText: string;
  };
  footerText: string;
  premiumLabel?: string;
  exportMetadata?: {
    premiumOnly: boolean;
    exportType: 'apple-wallet' | 'preview';
  };
  spacing: {
    cardRadius: number;
    fieldGap: number;
    listGap: number;
  };
};

export const TRAVIO_PASS_COLOURS = {
  backgroundColor: colours.charcoal,
  foregroundColor: colours.white,
  labelColor: colours.cream,
  accentColor: colours.coral,
  panelColor: 'rgba(255,252,247,0.12)',
};

function formatDateRange(trip: Pick<Trip, 'startDate' | 'endDate' | 'createdAt'>) {
  const format = (value: string) =>
    new Date(value).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  if (trip.startDate && trip.endDate) return `${format(trip.startDate)} - ${format(trip.endDate)}`;
  if (trip.startDate) return format(trip.startDate);
  return `Created ${format(trip.createdAt)}`;
}

function categoryIcon(category?: string): keyof typeof Ionicons.glyphMap {
  const normalised = normaliseCategory(category ?? '');

  if (normalised === 'Food') return 'restaurant-outline';
  if (normalised === 'Nature' || normalised === 'Beaches') return 'leaf-outline';
  if (normalised === 'Shopping') return 'bag-outline';
  if (normalised === 'Museums' || normalised === 'Culture') return 'library-outline';
  if (normalised === 'Family activities') return 'happy-outline';
  if (normalised === 'Adventure') return 'trail-sign-outline';
  if (normalised === 'Nightlife') return 'moon-outline';
  return 'location-outline';
}

function itemKey(day: Pick<TripItineraryDay, 'dayNumber'>, item: TripItineraryItem) {
  return `${day.dayNumber}-${item.time}-${item.attractionId}`;
}

function coverForStops(stops: TripPassCardStop[], fallbackCategory?: string) {
  return stops.find((stop) => stop.imageUrl)?.imageUrl ?? fallbackTravelImage(fallbackCategory);
}

function stopSubtitle(item: TripItineraryItem) {
  return [item.category, item.area, item.estimatedDuration].filter(Boolean).join(' · ') || 'Saved stop';
}

function toPassStops(day: TripItineraryDay): TripPassCardStop[] {
  return day.items.map((item, index) => ({
    key: itemKey(day, item),
    order: item.travelOrder ?? index + 1,
    time: item.time || `Stop ${index + 1}`,
    title: item.placeName || 'Saved place',
    subtitle: stopSubtitle(item),
    address: item.address,
    notes: item.notes,
    imageUrl: item.imageUrl,
    icon: categoryIcon(item.category),
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}

export function buildTripPassCardModel(trip: Trip): TripPassCardModel {
  const firstDay = trip.itineraryDays[0];
  const stops = trip.itineraryDays.flatMap(toPassStops);
  const coverCategory = firstDay?.items[0]?.category ?? trip.savedPlaces[0]?.category;
  const coverImage = trip.savedPlaces[0]?.imageUrl || coverForStops(stops, coverCategory);

  return {
    id: trip.id,
    kind: 'trip',
    brand: 'Travio',
    title: trip.title || `${trip.destination} trip`,
    heading: trip.destination || 'Your trip',
    subheading: `${trip.itineraryDays.length} day${trip.itineraryDays.length === 1 ? '' : 's'} · ${trip.savedPlaces.length} saved place${trip.savedPlaces.length === 1 ? '' : 's'}`,
    dateText: formatDateRange(trip),
    stopCountText: `${stops.length} stop${stops.length === 1 ? '' : 's'}`,
    coverImage,
    stops: stops.slice(0, 5),
    colours: TRAVIO_PASS_COLOURS,
    barcode: {
      message: trip.premiumData?.passBarcodeMessage ?? `travio:trip:${trip.id}`,
      altText: `Travio pass ${trip.id}`,
    },
    footerText: 'Travio Premium itinerary pass',
    premiumLabel: 'Premium pass preview',
    exportMetadata: {
      premiumOnly: true,
      exportType: 'apple-wallet',
    },
    spacing: {
      cardRadius: 28,
      fieldGap: 12,
      listGap: 8,
    },
  };
}

export function buildDayPassCardModel(trip: Trip, day: TripItineraryDay): TripPassCardModel {
  const stops = toPassStops(day);

  return {
    id: `${trip.id}-day-${day.dayNumber}`,
    kind: 'day',
    brand: 'Travio',
    title: trip.title || `${trip.destination} trip`,
    heading: `Day ${day.dayNumber}`,
    subheading: day.theme || day.title || trip.destination,
    dateText: formatDateRange(trip),
    stopCountText: `${stops.length} stop${stops.length === 1 ? '' : 's'}`,
    coverImage: day.coverImageUrl || coverForStops(stops, day.items[0]?.category),
    stops,
    colours: TRAVIO_PASS_COLOURS,
    barcode: {
      message: `travio:trip:${trip.id}:day:${day.dayNumber}`,
      altText: `Travio day ${day.dayNumber} pass`,
    },
    footerText: 'Travio Premium itinerary pass',
    premiumLabel: 'Day pass preview',
    exportMetadata: {
      premiumOnly: true,
      exportType: 'apple-wallet',
    },
    spacing: {
      cardRadius: 28,
      fieldGap: 12,
      listGap: 8,
    },
  };
}

function escapeHtml(value: string | undefined) {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function tripPassModelsToHtml(models: TripPassCardModel[]) {
  const cards = models
    .map(
      (model) => `
        <section class="pass">
          <img class="cover" src="${escapeHtml(model.coverImage)}" alt="" />
          <div class="content">
            <div class="brand">
              <strong>${escapeHtml(model.brand)}</strong>
              <span>${escapeHtml(model.premiumLabel)}</span>
            </div>
            <p class="label">${escapeHtml(model.title)}</p>
            <h1>${escapeHtml(model.heading)}</h1>
            <h2>${escapeHtml(model.subheading)}</h2>
            <div class="meta">
              <span>${escapeHtml(model.dateText)}</span>
              <span>${escapeHtml(model.stopCountText)}</span>
            </div>
            <ol>
              ${model.stops
                .map(
                  (stop) => `
                    <li>
                      <strong>${escapeHtml(stop.time)} · ${escapeHtml(stop.title)}</strong>
                      <span>${escapeHtml([stop.subtitle, stop.address].filter(Boolean).join(' · '))}</span>
                    </li>
                  `
                )
                .join('')}
            </ol>
            <div class="barcode">${escapeHtml(model.barcode.message)}</div>
            <footer>${escapeHtml(model.footerText)}</footer>
          </div>
        </section>
      `
    )
    .join('');

  return `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          body { margin: 0; padding: 28px; background: #FFF6E8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #FFFCF7; }
          .pass { max-width: 420px; margin: 0 auto 24px; overflow: hidden; border-radius: 28px; background: ${TRAVIO_PASS_COLOURS.backgroundColor}; page-break-inside: avoid; }
          .cover { width: 100%; height: 168px; object-fit: cover; display: block; }
          .content { padding: 20px; }
          .brand, .meta { display: flex; justify-content: space-between; gap: 12px; align-items: center; }
          .brand span, .label, .meta, footer { color: rgba(255,252,247,0.74); font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0; }
          h1 { margin: 8px 0 0; font-size: 30px; line-height: 35px; }
          h2 { margin: 2px 0 14px; color: #FFF6E8; font-size: 17px; line-height: 22px; }
          ol { margin: 16px 0; padding: 0; list-style: none; }
          li { margin: 8px 0; padding: 10px; border-radius: 14px; background: rgba(255,252,247,0.12); }
          li strong, li span { display: block; }
          li span { margin-top: 3px; color: rgba(255,252,247,0.72); line-height: 18px; }
          .barcode { margin: 18px 0 12px; padding: 16px; border-radius: 18px; background: #FFFCF7; color: #181513; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; text-align: center; overflow-wrap: anywhere; }
          footer { text-align: center; }
        </style>
      </head>
      <body>${cards}</body>
    </html>
  `;
}

export function buildLegacyPassModelFromItinerary(itinerary: Itinerary): TripPassCardModel {
  const now = itinerary.createdAt || new Date().toISOString();
  const day: TripItineraryDay = {
    dayNumber: 1,
    title: itinerary.destination,
    theme: itinerary.destination,
    items: itinerary.days.flatMap((itineraryDay) => itineraryDay.items),
  };
  const trip: Trip = {
    id: itinerary.id,
    title: `${itinerary.destination} trip`,
    destination: itinerary.destination,
    savedPlaces: [],
    itineraryDays: [
      {
        ...day,
        coverImageUrl: day.items[0]?.imageUrl,
      },
    ],
    createdAt: now,
    updatedAt: now,
    isArchived: false,
    completionState: {
      completedStops: {},
      completedDays: {},
    },
  };

  return buildTripPassCardModel(trip);
}

export function modelHasMapCoordinates(model: TripPassCardModel) {
  return model.stops.some((stop) => Number.isFinite(Number(stop.latitude)) && Number.isFinite(Number(stop.longitude)));
}
