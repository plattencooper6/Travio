import { Attraction } from '../types/attraction';

export async function searchTripadvisorLocations(query: string, category: 'attractions') {
  void query;
  void category;
  // Real Tripadvisor API calls should run through your backend or a serverless function.
  // Keep API keys off the mobile client and return normalised Attraction-like records here.
  return [];
}

export async function getTripadvisorLocationDetails(locationId: string): Promise<Partial<Attraction> | null> {
  void locationId;
  // Location Details can return name, address, rating and Tripadvisor URL.
  return null;
}

export async function getTripadvisorLocationPhotos(locationId: string) {
  void locationId;
  // Location Photos can return licensed image URLs when your backend attaches attribution.
  return [];
}

export async function getTripadvisorLocationReviews(locationId: string) {
  void locationId;
  // Location Reviews can return recent public review snippets for summary generation.
  return [];
}
