import { Attraction } from '../types/attraction';
import { resolveDestinationWithLocationIq, searchNearbyPlacesWithLocationIq } from './locationIq';
import { fallbackTravelImage } from './placeImages';

export async function searchNearbyAttractions(latitude: number, longitude: number): Promise<Attraction[]> {
  const places = await searchNearbyPlacesWithLocationIq(latitude, longitude, 'tourism', 10000);
  return places.map((place): Attraction => ({
    id: `locationiq-${place.id}`,
    name: place.name,
    category: place.category,
    description: `A nearby ${place.category.toLowerCase()} found with LocationIQ.`,
    imageUrl: fallbackTravelImage(place.category),
    rating: 4.2,
    reviewCount: 0,
    address: place.address,
    latitude: place.latitude,
    longitude: place.longitude,
    distanceText: place.distanceMeters ? `${Math.round(place.distanceMeters / 100) / 10} km away` : 'Nearby',
    openingHours: 'Check local opening hours',
    estimatedCost: 'Varies',
    estimatedTime: '1-2 hours',
    bestTimeToVisit: 'Late morning',
    reviewSummary: `Suggested from LocationIQ nearby places around your selected area.`,
    source: 'locationiq_places',
  }));
}

export async function searchDestinationAttractions(destinationName: string): Promise<Attraction[]> {
  const destination = await resolveDestinationWithLocationIq(destinationName);
  if (!destination) return [];
  return searchNearbyAttractions(destination.latitude, destination.longitude);
}
