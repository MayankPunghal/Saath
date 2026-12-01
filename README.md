# Saath

Wedding planner PWA for the whole family: guests, rooms, events, bookings, budget and WhatsApp invites. Username + password sign-in (no email); a family code keeps outsiders out. Live sync via Supabase realtime.

## Run
```
npm install
npm run dev
```
With no env vars it stores data in the browser only (good for trying it out).

## Go live with Supabase
1. Create a Supabase project and turn off Authentication > Sign In / Providers > Email > Confirm email.
2. Add repo secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_DB_URL` (Session pooler string). Pushing to `main` applies `supabase/setup.sql` and deploys. All SQL changes go through that file and that workflow only.
3. Open the link on each phone, then Install app from Settings (or Add to Home Screen).

The first person to sign up chooses the family code; everyone else needs it to join, and nobody without it can read any data.
