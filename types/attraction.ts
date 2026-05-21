export type AttractionSource = 'mock' | 'tripadvisor' | 'locationiq_places';

export type Attraction = {
  id: string;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  address: string;
  latitude: number;
  longitude: number;
  distanceText: string;
  openingHours: string;
  estimatedCost: string;
  estimatedTime: string;
  bestTimeToVisit: string;
  reviewSummary: string;
  source: AttractionSource;
  externalUrl?: string;
  tripadvisorLocationId?: string;
  recommendationScore?: number;
  recommendationReason?: string;
};
