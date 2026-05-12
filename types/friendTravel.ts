import { Attraction } from './attraction';

export type FriendTravel = {
  id: string;
  name: string;
  avatarUrl?: string;
  destinationsVisited: string[];
  recommendedAttractions: Attraction[];
  favouriteDestination: string;
  privacyLevel: 'private' | 'friends' | 'friends_family';
};
