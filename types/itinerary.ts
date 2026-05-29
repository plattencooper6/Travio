import { TravelPace } from './preferences';

export type ItineraryItem = {
  time: string;
  attractionId: string;
  placeName: string;
  notes: string;
  estimatedDuration: string;
  area?: string;
  timeOfDay?: 'Morning' | 'Lunch' | 'Afternoon' | 'Evening';
  travelOrder?: number;
  category?: string;
  address?: string;
  imageUrl?: string;
  latitude?: number;
  longitude?: number;
};

export type ItineraryDay = {
  dayNumber: number;
  title: string;
  items: ItineraryItem[];
};

export type Itinerary = {
  id: string;
  destination: string;
  days: ItineraryDay[];
  createdAt: string;
};

export type ItineraryOptions = {
  numberOfDays: number;
  startTime: string;
  travelPace: TravelPace;
};
