import { Attraction } from '../types/attraction';
import { Itinerary, ItineraryItem, ItineraryOptions } from '../types/itinerary';
import { normaliseCategory } from './userPreferences';

const slots = [
  { label: 'Morning', preferred: ['Nature', 'Landmarks', 'Beaches', 'Adventure'] },
  { label: 'Lunch', preferred: ['Food'] },
  { label: 'Afternoon', preferred: ['Museums', 'Culture', 'Shopping', 'Family activities'] },
  { label: 'Evening', preferred: ['Nightlife', 'Food', 'Landmarks', 'Beaches'] },
];

const paceLimit = {
  relaxed: 2,
  normal: 3,
  packed: 4,
};

function addHours(time: string, hours: number) {
  const [hourText = '9', minuteText = '00'] = time.split(':');
  const date = new Date();
  date.setHours(Number(hourText), Number(minuteText), 0, 0);
  date.setMinutes(date.getMinutes() + hours * 60);

  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function pickAttraction(pool: Attraction[], preferred: string[], used: Set<string>) {
  const preferredAttraction = pool.find(
    (attraction) => !used.has(attraction.id) && preferred.includes(normaliseCategory(attraction.category))
  );
  return preferredAttraction ?? pool.find((attraction) => !used.has(attraction.id));
}

export function generateItinerary(
  destination: string,
  savedAttractions: Attraction[],
  options: ItineraryOptions
): Itinerary {
  const used = new Set<string>();
  const itemsPerDay = paceLimit[options.travelPace];
  const days = Array.from({ length: options.numberOfDays }, (_, dayIndex) => {
    const daySlots = slots.slice(0, itemsPerDay);
    const items = daySlots
      .map((slot, slotIndex): ItineraryItem | null => {
        const attraction = pickAttraction(savedAttractions, slot.preferred, used);
        if (!attraction) return null;
        used.add(attraction.id);

        return {
          time: addHours(options.startTime, slotIndex * 3),
          attractionId: attraction.id,
          placeName: attraction.name,
          estimatedDuration: attraction.estimatedTime,
          notes: `${slot.label}: ${attraction.reviewSummary}`,
          category: attraction.category,
          address: attraction.address,
          imageUrl: attraction.imageUrl,
        };
      })
      .filter((item): item is ItineraryItem => Boolean(item));

    return {
      dayNumber: dayIndex + 1,
      title: `Day ${dayIndex + 1} in ${destination}`,
      items,
    };
  });

  return {
    id: `itinerary-${Date.now()}`,
    destination,
    days,
    createdAt: new Date().toISOString(),
  };
}

export function buildSavedItinerary(destination: string, savedAttractions: Attraction[]): Itinerary {
  return {
    id: `saved-itinerary-${savedAttractions.map((place) => place.id).join('-') || 'empty'}`,
    destination,
    days: [
      {
        dayNumber: 1,
        title: `Saved places for ${destination}`,
        items: savedAttractions.map((attraction, index) => ({
          time: `Stop ${index + 1}`,
          attractionId: attraction.id,
          placeName: attraction.name,
          estimatedDuration: attraction.estimatedTime,
          notes: attraction.description || attraction.reviewSummary,
          category: attraction.category,
          address: attraction.address,
          imageUrl: attraction.imageUrl,
        })),
      },
    ],
    createdAt: new Date().toISOString(),
  };
}

export function itineraryToText(itinerary: Itinerary) {
  return [
    `Travio itinerary for ${itinerary.destination}`,
    `Created ${new Date(itinerary.createdAt).toLocaleDateString()}`,
    '',
    ...itinerary.days.flatMap((day) => [
      day.title,
      ...day.items.map((item) => `${item.time} - ${item.placeName} (${item.category ?? 'Place'}, ${item.estimatedDuration})\n${item.address ?? ''}\n${item.notes}`),
      '',
    ]),
  ].join('\n');
}

export function itineraryToHtml(itinerary: Itinerary) {
  const dayMarkup = itinerary.days
    .map(
      (day) => `
        <section>
          <h2>${day.title}</h2>
          ${day.items
            .map(
              (item) => `
                <article>
                  ${item.imageUrl ? `<img src="${item.imageUrl}" alt="" />` : ''}
                  <strong>${item.time}</strong>
                  <h3>${item.placeName}</h3>
                  <p>${[item.category, item.address, item.estimatedDuration].filter(Boolean).join(' | ')}</p>
                  <p>${item.notes}</p>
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
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #121212; padding: 32px; }
          h1 { font-size: 32px; margin-bottom: 4px; }
          h2 { margin-top: 28px; border-bottom: 1px solid #E6DED1; padding-bottom: 8px; }
          article { margin: 16px 0; padding: 16px; border: 1px solid #E6DED1; border-radius: 12px; page-break-inside: avoid; }
          img { width: 100%; height: 180px; object-fit: cover; border-radius: 10px; margin-bottom: 12px; }
          strong { color: #2563EB; }
          p { color: #4E4A42; }
        </style>
      </head>
      <body>
        <h1>Travio itinerary</h1>
        <p>${itinerary.destination}</p>
        ${dayMarkup}
      </body>
    </html>
  `;
}
