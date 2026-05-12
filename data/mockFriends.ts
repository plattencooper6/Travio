import { mockAttractions } from './mockAttractions';
import { FriendTravel } from '../types/friendTravel';

const byId = (id: string) => {
  const attraction = mockAttractions.find((item) => item.id === id);
  if (!attraction) {
    throw new Error(`Missing mock attraction: ${id}`);
  }
  return attraction;
};

export const mockFriends: FriendTravel[] = [
  {
    id: 'friend-mum',
    name: 'Mum',
    avatarUrl: 'https://i.pravatar.cc/160?img=47',
    destinationsVisited: ['Paris', 'Adelaide', 'Gold Coast'],
    favouriteDestination: 'Paris',
    recommendedAttractions: [byId('adelaide-botanic-garden'), byId('mount-lofty')],
    privacyLevel: 'friends_family',
  },
  {
    id: 'friend-joe',
    name: 'Joe',
    avatarUrl: 'https://i.pravatar.cc/160?img=12',
    destinationsVisited: ['Tokyo', 'Gold Coast'],
    favouriteDestination: 'Tokyo',
    recommendedAttractions: [byId('surfers-paradise'), byId('broadbeach-dining')],
    privacyLevel: 'friends',
  },
  {
    id: 'friend-ella',
    name: 'Ella',
    avatarUrl: 'https://i.pravatar.cc/160?img=32',
    destinationsVisited: ['Gold Coast', 'Byron Bay', 'Melbourne'],
    favouriteDestination: 'Gold Coast',
    recommendedAttractions: [byId('burleigh-heads'), byId('currumbin-wildlife')],
    privacyLevel: 'friends_family',
  },
];
