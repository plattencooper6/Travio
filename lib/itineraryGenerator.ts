import { Attraction } from '../types/attraction';
import { Itinerary, ItineraryItem, ItineraryOptions } from '../types/itinerary';
import { hasLocationIqApiKey, optimizeRouteWithLocationIq } from './locationIq';
import { normaliseCategory } from './userPreferences';

const slots = [
  { label: 'Morning' as const, start: '09:00', preferred: ['Nature', 'Landmarks', 'Beaches', 'Adventure'] },
  { label: 'Lunch' as const, start: '12:30', preferred: ['Food'] },
  { label: 'Afternoon' as const, start: '14:30', preferred: ['Museums', 'Culture', 'Shopping', 'Family activities'] },
  { label: 'Evening' as const, start: '18:00', preferred: ['Nightlife', 'Food', 'Landmarks', 'Beaches'] },
];

const paceLimit = {
  relaxed: 2,
  normal: 3,
  packed: 4,
};

function addMinutes(time: string, minutes: number) {
  const [hourText = '9', minuteText = '00'] = time.split(':');
  const date = new Date();
  date.setHours(Number(hourText), Number(minuteText), 0, 0);
  date.setMinutes(date.getMinutes() + minutes);

  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function escapeHtml(value: string | undefined) {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function readCoordinates(attraction: Attraction) {
  const latitude = Number(attraction.latitude);
  const longitude = Number(attraction.longitude);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude === 0 && longitude === 0) return null;

  return { latitude, longitude };
}

function distanceBetween(first: Attraction, second: Attraction) {
  const firstCoordinates = readCoordinates(first);
  const secondCoordinates = readCoordinates(second);

  if (!firstCoordinates || !secondCoordinates) return Number.POSITIVE_INFINITY;

  const earthRadiusKm = 6371;
  const latDistance = toRadians(secondCoordinates.latitude - firstCoordinates.latitude);
  const lngDistance = toRadians(secondCoordinates.longitude - firstCoordinates.longitude);
  const firstLat = toRadians(firstCoordinates.latitude);
  const secondLat = toRadians(secondCoordinates.latitude);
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

function areaOf(attraction: Attraction) {
  const cleanAddress = attraction.address.trim();
  if (!cleanAddress) return 'Nearby area';

  const parts = cleanAddress.split(',').map((part) => part.trim()).filter(Boolean);
  const area = parts.length > 1 ? parts[parts.length - 1] : parts[0];

  return area
    .replace(/\b(ACT|NSW|NT|QLD|SA|TAS|VIC|WA)\b/g, '')
    .replace(/\b\d{4,6}\b/g, '')
    .trim() || area;
}

function fallbackOrder(attractions: Attraction[]) {
  return attractions
    .map((attraction, index) => ({ attraction, index }))
    .sort((first, second) => {
      const areaCompare = areaOf(first.attraction).localeCompare(areaOf(second.attraction));
      if (areaCompare) return areaCompare;

      const categoryCompare = normaliseCategory(first.attraction.category).localeCompare(normaliseCategory(second.attraction.category));
      if (categoryCompare) return categoryCompare;

      return first.index - second.index;
    })
    .map((item) => item.attraction);
}

function slotForAttraction(attraction: Attraction) {
  const bestTime = attraction.bestTimeToVisit.toLowerCase();
  const category = normaliseCategory(attraction.category);

  if (bestTime.includes('evening') || bestTime.includes('sunset') || category === 'Nightlife') return slots[3];
  if (bestTime.includes('lunch') || category === 'Food') return slots[1];
  if (bestTime.includes('afternoon') || category === 'Museums' || category === 'Shopping') return slots[2];

  return slots.find((slot) => slot.preferred.includes(category)) ?? slots[0];
}

function orderByRoute(attractions: Attraction[]) {
  if (attractions.length < 2) return attractions;
  if (!attractions.every(readCoordinates)) return fallbackOrder(attractions);

  const ordered = [attractions[0]];
  const remaining = attractions.slice(1);

  while (remaining.length) {
    const current = ordered[ordered.length - 1];
    const nextIndex = remaining.reduce((bestIndex, attraction, index) => {
      const bestDistance = distanceBetween(current, remaining[bestIndex]);
      const nextDistance = distanceBetween(current, attraction);
      return nextDistance < bestDistance ? index : bestIndex;
    }, 0);

    ordered.push(remaining.splice(nextIndex, 1)[0]);
  }

  return ordered;
}

async function orderByLocationIq(attractions: Attraction[]) {
  if (!hasLocationIqApiKey() || attractions.length < 3 || !attractions.every(readCoordinates)) {
    return null;
  }

  const stops = attractions.map((attraction) => ({
    attraction,
    coordinates: {
      lat: attraction.latitude,
      lng: attraction.longitude,
    },
  }));
  const ordered = await optimizeRouteWithLocationIq(stops);

  return ordered?.map((stop) => stop.attraction) ?? null;
}

function buildItem(attraction: Attraction, routeIndex: number, slotOffset: number): ItineraryItem {
  const slot = slotForAttraction(attraction);
  const area = areaOf(attraction);

  return {
    time: addMinutes(slot.start, slotOffset * 20),
    attractionId: attraction.id,
    placeName: attraction.name,
    estimatedDuration: attraction.estimatedTime,
    notes: attraction.description || attraction.reviewSummary,
    category: attraction.category,
    address: attraction.address,
    imageUrl: attraction.imageUrl,
    latitude: attraction.latitude,
    longitude: attraction.longitude,
    area,
    timeOfDay: slot.label,
    travelOrder: routeIndex + 1,
  };
}

function itemSlotIndex(item: ItineraryItem) {
  return slots.findIndex((slot) => slot.label === item.timeOfDay);
}

export function themeForDay(dayItems: ItineraryItem[], destination: string) {
  const categories = dayItems.map((item) => normaliseCategory(item.category ?? '')).filter(Boolean);
  const dominant = categories.reduce<Record<string, number>>((counts, category) => {
    counts[category] = (counts[category] ?? 0) + 1;
    return counts;
  }, {});
  const ordered = Object.entries(dominant).sort((first, second) => second[1] - first[1]).map(([category]) => category);

  if (ordered.includes('Food')) return 'Food + City Walk';
  if (ordered.includes('Museums') || ordered.includes('Culture')) return 'Culture + Museums';
  if (ordered.includes('Nature') || ordered.includes('Beaches') || ordered.includes('Landmarks')) return 'Nature + Scenic Stops';
  if (ordered.includes('Shopping')) return 'Shopping + Local Streets';
  if (ordered.includes('Family activities')) return 'Family + Easy Day';
  if (ordered.includes('Adventure')) return 'Adventure + Outdoor Stops';

  const firstArea = dayItems.find((item) => item.area)?.area;
  return firstArea ? `${firstArea} Highlights` : `${destination} Highlights`;
}

function buildItineraryFromOrderedAttractions(destination: string, orderedAttractions: Attraction[], options: ItineraryOptions): Itinerary {
  const itemsPerDay = paceLimit[options.travelPace];
  const numberOfDays = Math.max(1, options.numberOfDays, Math.ceil(orderedAttractions.length / itemsPerDay));
  const items = orderedAttractions.map((attraction, index) => buildItem(attraction, index, index % itemsPerDay));

  const days = Array.from({ length: numberOfDays }, (_, dayIndex) => {
    const dayItems = items
      .slice(dayIndex * itemsPerDay, dayIndex * itemsPerDay + itemsPerDay)
      .sort((first, second) => itemSlotIndex(first) - itemSlotIndex(second) || (first.travelOrder ?? 0) - (second.travelOrder ?? 0));
    const theme = themeForDay(dayItems, destination);

    return {
      dayNumber: dayIndex + 1,
      title: `Day ${dayIndex + 1}: ${theme}`,
      items: dayItems,
    };
  }).filter((day) => day.items.length > 0);

  return {
    id: `itinerary-${Date.now()}`,
    destination,
    days,
    createdAt: new Date().toISOString(),
  };
}

export function generateItinerary(
  destination: string,
  savedAttractions: Attraction[],
  options: ItineraryOptions
): Itinerary {
  const routeOrderedAttractions = orderByRoute(savedAttractions);
  return buildItineraryFromOrderedAttractions(destination, routeOrderedAttractions, options);
}

export async function generateLogicalItinerary(
  destination: string,
  savedAttractions: Attraction[],
  options: ItineraryOptions
): Promise<Itinerary> {
  const locationIqOrderedAttractions = await orderByLocationIq(savedAttractions).catch(() => null);
  return buildItineraryFromOrderedAttractions(destination, locationIqOrderedAttractions ?? orderByRoute(savedAttractions), options);
}

export function buildSavedItinerary(destination: string, savedAttractions: Attraction[]): Itinerary {
  const ordered = orderByRoute(savedAttractions);

  return {
    id: `saved-itinerary-${ordered.map((place) => place.id).join('-') || 'empty'}`,
    destination,
    days: [
      {
        dayNumber: 1,
        title: `Saved places for ${destination}`,
        items: ordered.map((attraction, index) => buildItem(attraction, index, index)),
      },
    ],
    createdAt: new Date().toISOString(),
  };
}

export function itineraryToText(itinerary: Itinerary) {
  return [
    `Travio travel plan for ${itinerary.destination}`,
    `Created ${new Date(itinerary.createdAt).toLocaleDateString()}`,
    '',
    ...itinerary.days.flatMap((day) => [
      day.title,
      ...day.items.map((item) =>
        `${item.time} - ${item.placeName} (${[item.area, item.category, item.estimatedDuration].filter(Boolean).join(', ')})\n${item.address ?? ''}\n${item.notes}`
      ),
      '',
    ]),
  ].join('\n');
}

export function itineraryToHtml(itinerary: Itinerary) {
  const dayMarkup = itinerary.days
    .map(
      (day) => `
        <section>
          <h2>${escapeHtml(day.title)}</h2>
          ${day.items
            .map(
              (item) => `
                <article>
                  ${item.imageUrl ? `<img src="${escapeHtml(item.imageUrl)}" alt="" />` : ''}
                  <div class="meta">${escapeHtml(item.timeOfDay)} - Stop ${item.travelOrder ?? ''}</div>
                  <strong>${escapeHtml(item.time)}</strong>
                  <h3>${escapeHtml(item.placeName)}</h3>
                  <p>${escapeHtml([item.area, item.category, item.address, item.estimatedDuration].filter(Boolean).join(' | '))}</p>
                  <p>${escapeHtml(item.notes)}</p>
                </article>
              `
            )
            .join('')}
        </section>
      `
    )
    .join('');

  return `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111114; background: #F8F4EC; padding: 32px; }
          h1 { font-size: 34px; margin-bottom: 4px; }
          h2 { margin-top: 28px; border-bottom: 1px solid #E8E1D6; padding-bottom: 8px; }
          article { margin: 16px 0; padding: 16px; background: #FFFFFF; border: 1px solid #E8E1D6; border-radius: 12px; page-break-inside: avoid; }
          img { width: 100%; height: 190px; object-fit: cover; border-radius: 10px; margin-bottom: 12px; }
          strong, .meta { color: #111114; font-weight: 800; }
          .meta { font-size: 12px; text-transform: uppercase; letter-spacing: 0; color: #71717A; }
          p { color: #4E4A42; line-height: 1.45; }
        </style>
      </head>
      <body>
        <h1>Travio travel plan</h1>
        <p>${escapeHtml(itinerary.destination)}</p>
        ${dayMarkup}
      </body>
    </html>
  `;
}
