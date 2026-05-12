import { mockAttractions } from '../data/mockAttractions';
import { mockFriends } from '../data/mockFriends';
import { Attraction } from '../types/attraction';

export async function getAttractionsForDestination(destination: string): Promise<Attraction[]> {
  const query = destination.trim().toLowerCase();

  if (!query) return [];
  if (query.includes('gold coast') || query.includes('surfers') || query.includes('broadbeach')) {
    return mockAttractions.filter(
      (attraction) =>
        attraction.address.includes('QLD') ||
        attraction.distanceText.toLowerCase().includes('gold coast') ||
        attraction.distanceText.toLowerCase().includes('surfers')
    );
  }

  if (query.includes('adelaide') || query.includes('south australia') || query.includes('sa')) {
    return mockAttractions.filter((attraction) => attraction.address.includes('SA'));
  }

  return mockAttractions;
}

export async function getFriendTravelRecommendations() {
  return mockFriends;
}

// This file is intentionally thin so real data sources can replace the mock layer later.
// A production app should call a backend that normalises Tripadvisor, Google Places and app data.
