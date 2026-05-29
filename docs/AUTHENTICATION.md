# Travio Supabase OTP Auth Setup

Travio uses Supabase email OTP authentication with Expo Router and AsyncStorage session persistence. Profile rows are stored in your `public."TravioTable1"` table, optional per-user app state is stored in `public.travio_app_state`, and itinerary objects are stored in `public.trips`.

## Install

```bash
npx expo install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill
```

This repo already has those dependencies installed in `package.json` and `package-lock.json`.

## Environment

Create `.env.local` from `.env.example`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
EXPO_PUBLIC_SUPABASE_STATE_TABLE=travio_app_state
```

Only use the public anon/publishable key in Expo. Never put a `service_role` key in the app.

## Database

Run [`supabase/travio_app_state.sql`](../supabase/travio_app_state.sql) in the Supabase SQL Editor.

It creates:

- `public."TravioTable1"` for profiles
- `public.travio_app_state` for saved app state
- `public.trips` for saved itinerary objects and pass-preview data
- RLS policies so users can only access their own rows
- A private trigger that creates a `TravioTable1` profile after signup
- Column-level grants so `premium_status` cannot be changed by the mobile client

Because `TravioTable1` uses capital letters, keep it quoted in SQL as `public."TravioTable1"`.

## Supabase Auth Dashboard

Go to Authentication > Providers > Email:

- Enable Email provider.
- Enable email OTP / passwordless sign-in.
- Set Email OTP Expiration to a short window, such as 10 minutes.
- Keep OTP request rate limits enabled.
- Disable password signups if you want OTP-only authentication in the dashboard.

Email OTP uses the Magic Link template. Go to Authentication > Email Templates > Magic Link and include `{{ .Token }}` instead of only a link.

Subject:

```text
Your Travio login code
```

Body:

```html
<h2>Your Travio login code</h2>
<p>Enter this 6-digit code in Travio:</p>
<p style="font-size: 32px; font-weight: 700; letter-spacing: 6px;">{{ .Token }}</p>
<p>This code is single-use and expires soon. If you did not request it, you can ignore this email.</p>
```

Redirect URLs are not required for the OTP login flow because users enter the code directly in the app.

## Production Email

Supabase default email is for development only. For real users, configure Authentication > SMTP Settings.

Resend setup:

1. Verify a sending domain in Resend, ideally `auth.yourdomain.com`.
2. Add SPF, DKIM and DMARC records from Resend.
3. In Supabase SMTP settings:
   - Sender name: `Travio`
   - Sender email: `no-reply@auth.yourdomain.com`
   - SMTP host: `smtp.resend.com`
   - Port: `587`
   - Username: `resend`
   - Password: your Resend API key
4. Disable link tracking for auth emails if your provider offers it.

## Test On iPhone And Android

1. Run `npx expo start`.
2. Open Travio in Expo Go or a development build.
3. Enter a real name and email on the Travio auth screen.
4. Confirm the app shows the 6-digit code screen.
5. Open the email, copy the code, and enter it in Travio.
6. Confirm you enter the app and can close/reopen Travio without signing in again.
7. Log out, request another code, and verify resend stays disabled during cooldown.
8. Try an incorrect or expired code and confirm Travio shows a clean inline error.

## Publish Securely Later

- Use custom SMTP before production.
- Keep `premium_status` updated only from trusted server-side code, such as a Stripe webhook.
- Move third-party APIs that require secret keys into serverless functions.
- Enable CAPTCHA/rate limiting before public launch.
- Generate Supabase TypeScript types from the live database in CI.
- Add OAuth later only if it improves conversion; keep the OTP flow as the simplest fallback.

## Common Mistakes

- Forgetting to put `{{ .Token }}` in the Magic Link template.
- Using `{{ .ConfirmationURL }}` only, which sends a link instead of an in-app code.
- Forgetting to restart Expo after changing `.env.local`.
- Using the default Supabase sender for public users.
- Setting OTP expiry too long.
- Forgetting that `TravioTable1` must be quoted in SQL.
- Exposing the service role key in the Expo app.
- Allowing users to update `premium_status` directly.
