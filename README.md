# Saath

Wedding planner PWA for the whole family: guests, rooms, events, bookings and payments. No login; everyone with the link shares one live board (Supabase realtime).

## Run
```
npm install
npm run dev
```
With no env vars it stores data in the browser only (good for trying it out).

## Go live with Supabase
1. Create a Supabase project; SQL Editor, paste `supabase/setup.sql`, Run.
2. Copy `.env.example` to `.env.local`, fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the anon/publishable key).
3. Push to `main`: the Pages workflow builds and publishes it. Open the link on each phone, then Add to Home Screen.

No login means anyone holding the link can read and edit. Share it only with family.
