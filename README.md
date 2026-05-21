# Travio

Travio is an Expo + React Native MVP for a travel discovery and planning app.

## Run

```bash
npm install
npx expo start
```

Use the Expo app, Android emulator or iOS simulator from the Expo dev tools.

Demo account:

```text
demo@travio.app
Password123
```

## MVP Features

- Mock sign up, login, forgot password and secure local session storage.
- Account-required access for Discover, Saved, Itinerary, Premium and Profile.
- Profile setup for interests, travel pace and budget style.
- Destination search with optional current location.
- Personalised swipe feed using mock attractions.
- Swipe right to save, swipe left to skip, plus backup action buttons.
- 3-second hover or long-press reveal on attraction cards.
- Saved places list with sorting and removal.
- Itinerary generation from saved places.
- Premium mock upgrade, friend and family travel previews, privacy settings.
- PDF itinerary export through `expo-print` and `expo-sharing` for Premium users.

## API Notes

Mock data lives in `data/mockAttractions.ts` and is loaded through `lib/api.ts`.

Future real integrations should be routed through a backend or serverless function:

- `lib/tripadvisor.ts` is prepared for Tripadvisor Location Search, Details, Photos and Reviews.
- `lib/locationIq.ts` handles LocationIQ geocoding, reverse geocoding, nearby places, map tiles, routing and route optimisation.
- Do not hardcode Tripadvisor, LocationIQ, Stripe or Supabase keys in frontend files; load them from environment variables.

## Supabase Later

Replace `lib/auth.ts` with Supabase Auth calls using the public anon key only. Suggested future tables:

- `users`
- `trips`
- `saved_places`
- `itineraries`
- `friends`
- `friend_travel_history`
- `user_preferences`
- `attraction_interactions`
