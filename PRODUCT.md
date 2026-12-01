# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Mayank (groom) and his parents, groom's side only. They plan the wedding of Mayank & Riya (12–16 Feb 2027) together from phones: one-handed, often on-site at events in daylight and crowds. Parents are older and less tech-comfortable; text must be large and plain. A shared family code gates access; no outsiders or vendors log in.

## Product Purpose

Saath is the family's single place to run the wedding: guest list with RSVP, rooms and who sleeps where, events and their schedule, vendor bookings with payments, a general to-do list, and WhatsApp invite messages. Success: nobody has to ask "who is coming / where do they sleep / what is due" because the app answers it at a glance.

## Positioning

Built for one family's groom-side logistics (Indian multi-day wedding: Haldi, Bhaat, Lagan, Mael, Nikasi, Wedding), not a generic wedding-planner or budget app. Useful before pretty.

## Operating Context

Installed as a PWA on Android phones. Supabase backend (realtime sync across family devices), hosted on GitHub Pages. Username + password only, no email; login = username + family code. English only.

## Capabilities and Constraints

Guests (RSVP, side, group heads, room), rooms/stay with auto-fill, events with invite tracking, bookings with multiple contacts and payments, to-do list, WhatsApp invite templates, settings (names, date, invite template, theme, install, backup). No total-budget view (removed by choice); item-wise payments only. All DB changes ship via supabase/setup.sql applied by the GitHub Actions deploy.

## Brand Commitments

Name: Saath. Default title "Mayank & Riya". Minimal, clean, minimal words.

## Evidence on Hand

Real guest list (28 guests), two vendor bookings from handwritten slips, five events. No testimonials, logos or photography.

## Product Principles

1. Useful before pretty: every screen answers a question or enables an action.
2. Minimal words; plain labels an elder relative understands.
3. Glanceable on a phone in sunlight: high contrast, large touch targets.
4. Family-only and simple to sign in; no friction for parents.
5. Both light and dark must stay comfortable to read.

## Accessibility & Inclusion

Older users and outdoor glare: WCAG AA minimum contrast, 44px touch targets, readable base text size, easy on the eyes in both themes.
