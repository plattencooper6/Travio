# Travio

Travio is an Expo + React Native MVP for a travel discovery and planning app.

## Run

```bash
npm install
npx expo start
```

Use Expo Go, a development build, Android emulator or iOS simulator from the Expo dev tools.

## Supabase Auth

Travio now uses real Supabase Auth instead of demo accounts:

- Email OTP signup and login
- 6-digit code verification inside the app
- Persistent Supabase sessions through AsyncStorage
- Profile rows created automatically in `public."TravioTable1"`
- Per-user app state stored in `public.travio_app_state` with RLS

Set these variables in `.env.local`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
EXPO_PUBLIC_SUPABASE_STATE_TABLE=travio_app_state
```

Run the SQL in [`supabase/travio_app_state.sql`](./supabase/travio_app_state.sql), then follow the full production setup in [`docs/AUTHENTICATION.md`](./docs/AUTHENTICATION.md).

## MVP Features

- Account-required access for Discover, Saved, Itinerary, Premium and Profile.
- Profile setup for interests, travel pace and budget style.
- Destination search with optional current location.
- Personalised swipe feed using mock attractions.
- Swipe right to save, swipe left to skip, plus backup action buttons.
- 3-second hover or long-press reveal on attraction cards.
- Saved places list with sorting and removal.
- Itinerary generation from saved places.
- Premium-gated itinerary limits, friend and family travel previews, privacy settings.
- PDF itinerary export through `expo-print` and `expo-sharing` for Premium users.

## API Notes

Mock attraction data lives in `data/mockAttractions.ts` and is loaded through `lib/api.ts`.

Future real integrations should be routed through a backend or serverless function:

- `lib/tripadvisor.ts` is prepared for Tripadvisor Location Search, Details, Photos and Reviews.
<<<<<<< Updated upstream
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
=======
- `lib/placesFallback.ts` is prepared for Google Places nearby and destination attraction search.
- Do not put Tripadvisor, Google Places, Stripe or Supabase service keys in the frontend.
>>>>>>> Stashed changes
