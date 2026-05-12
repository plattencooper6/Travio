import { Attraction } from '../types/attraction';

export async function searchNearbyAttractions(latitude: number, longitude: number): Promise<Attraction[]> {
  void latitude;
  void longitude;
  // Future Google Places integration can search nearby places, place details and imagery.
  // Proxy requests through a backend to protect API keys and enforce quota controls.
  return [];
}

export async function searchDestinationAttractions(destinationName: string): Promise<Attraction[]> {
  void destinationName;
  // Use this as a fallback when Tripadvisor results are sparse.
  return [];
}
