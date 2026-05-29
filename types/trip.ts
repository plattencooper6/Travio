import { Attraction } from './attraction';
import { ItineraryDay, ItineraryItem } from './itinerary';

export type TripCompletionState = {
  completedStops: Record<string, boolean>;
  completedDays: Record<string, boolean>;
};

export type TripItineraryItem = ItineraryItem & {
  completed?: boolean;
};

export type TripItineraryDay = Omit<ItineraryDay, 'items'> & {
  theme: string;
  coverImageUrl?: string;
  items: TripItineraryItem[];
};

export type TripPremiumData = {
  passBarcodeMessage?: string;
  exportCount?: number;
  lastExportedAt?: string;
  futureRouteOptimisation?: boolean;
};

export type Trip = {
  id: string;
  title: string;
  destination: string;
  startDate?: string;
  endDate?: string;
  savedPlaces: Attraction[];
  itineraryDays: TripItineraryDay[];
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
  completionState: TripCompletionState;
  premiumData?: TripPremiumData;
};
