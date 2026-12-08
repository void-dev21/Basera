# Product

<!-- impeccable:product-schema 1 -->

<!-- Recorded 2026-12-08 from the repository (README, src/, supabase/ migrations) without a live
     interview. Facts marked [inferred] are read from code and copy, not confirmed by the owner. -->

## Platform

android

<!-- The same Expo/React Native codebase also ships iOS, with one shared visual language (not
     per-OS adaptation); the published build is an Android APK from GitHub Actions. -->

## Users

**Students at FAST-NUCES** looking for a hostel bed near campus, usually for a semester or a year,
on a phone, often searching with friends who want to live together. Their job: find a bed they can
actually get, at a price and walk-time they can afford, without touring five hostels to discover
every bed is taken. Sign-in is restricted to `@nu.edu.pk` addresses (roll-number form,
`24p-0621@nu.edu.pk`), so the population is one university's students.

**Hostel owners** managing one or more hostels near campus, also on a phone, between other work.
Their job: keep free beds accurate, answer student requests within hours, and stop fielding calls
about beds that are already taken. Owner accounts are allow-listed by the Basera team.

## Product Purpose

Basera lets a student find and hold a specific free bed in a nearby hostel, and lets the hostel
owner keep that bed inventory truthful. Success: a student goes from "I need a room" to a confirmed
48-hour hold without a phone call, and an owner never double-books or shows a bed that is gone.

## Positioning

Inventory is counted in **beds, not hostels**, and a request locks those specific beds in the
database, so two students racing for the same bed cannot both win (`request_beds`). On top of that,
search fits a **whole friend group** (2–6 people) into one room or two rooms on the same floor, same
hostel, or nearby hostels, and ranks rooms against the lifestyle answers (sleep, study, smoking) of
students already living there. A hostel-listing directory cannot truthfully copy either the
bed-level hold or the group-and-roommate fit, because both depend on the owner maintaining real
bed state.

## Operating Context

- Vertical, single-column mobile screens ≥ 360 px wide; one hand, outdoors, variable connection.
- Distance is expressed as **walking minutes to campus**, not kilometres.
- Money is **PKR per bed per month** (`Rs 14,000/person · 12 min walk`).
- The booking currency is time: student requests → owner has **12 h** to answer → **48 h hold**
  (visit slot, then move-in) → expire or release, and the beds return to the market. A cron job
  releases expired holds and queues "ending soon" reminders every minute.
- Groups coordinate out of band (WhatsApp) and join in-app with a **6-digit group code** (older groups keep 4).
- Contact details are gated: the owner's phone (call/WhatsApp) and exact address appear only after
  a request is accepted.
- Owners work from a three-tab home (Requests, Rooms, Settings) and switch between several hostels.
- Admin-side trust: new hostels stay hidden from students until `verified` is set; emails in
  `owner_allowlist` are approved automatically.

## Capabilities and Constraints

Shipped: email/OTP (or password fallback) sign-in with role assignment; solo and group search with
budget, walk-time, must-have facilities, hostel type and priority sliders; bed-level holds with
expiry; group creation, join codes and member polling; room detail with up to 6 photos, address,
reviews and ratings; saved hostels; compare two options; move-in checklist and notes; visit-slot
booking; report a listing; in-app alerts and optional push; owner hostel setup, room/bed editing,
request accept/decline, multi-hostel switching.

Constraints that future work must respect:

- Expo SDK 52 / React Native 0.76 / TypeScript, Supabase (Postgres + RLS + Storage + Edge
  Functions) as the only backend. Row-level security on every table; nobody may change another
  user's data or their own role.
- No payment gateway and no fees/payroll/staff management — out of scope, not "coming soon" copy.
- Email delivery is currently off (`EMAIL_CODES_ENABLED = false` in `src/config.ts`); sign-in falls
  back to email + password and must keep working if codes are re-enabled.
- Language / Units / About in Settings are placeholders; do not promise them.
- Icons are hand-drawn SVG stand-ins for Figma glyphs (`src/components/Icon.tsx`), not the real
  assets.
- All Supabase traffic goes through `src/lib/network.ts` (progress bar, 4 s "slow connection",
  30 s give-up, offline notice); buttons whose label ends in an ellipsis show a spinner.

Terminology that is load-bearing for copy: bed, room, hostel, hold, request, visit slot, move-in,
group code, walk time, verified, best match, roommate fit.

## Brand Commitments

- Name **Basera** (a place to stay / one's abode). Never translated, never abbreviated.
- Tagline in use: "Find a bed, not just a hostel."
- Audience copy is plain, warm, short-sentence English, second person, no student slang, no
  marketing superlatives. The one standing factual boundary: "FAST students only".
- Palette, type scale and radius come from Figma variables named `Basera/*` and are recorded in
  `src/theme.ts`; the logo and success/error/empty illustrations are drawn in
  `src/components/Icon.tsx`. These are the identity assets on hand.

## Evidence on Hand

- Product truth in `README.md` (setup, flows, security model, known gaps).
- Database schema, security rules and booking functions in `supabase/migrations/001–004`.
- Realistic seed data in `supabase/seed.sql` (sample hostels) and `supabase/seed_demo.sql`
  (7 hostels, 16 rooms, holds in every state, reviews, favourites, reports, a group with code 4821).
- Design tokens in `src/theme.ts`; component library in `src/components/ui.tsx`.

Absences future work must not fabricate: no real hostel photography, no testimonials, no partner
logos, no press, no pricing plans, no user counts, no university endorsement beyond the email
domain check.

## Product Principles

1. **Bed-level truth.** Anything that shows availability must reflect rows the owner maintains; a
   stale "free bed" is the product's worst failure.
2. **No double-booking, ever.** Contention is resolved in the database with a clear, human message
   ("Another student booked one of those beds"), never by optimistic UI.
3. **Groups move together.** Any new flow must work for 2–6 friends as naturally as for one person.
4. **Time is the scarce thing.** Every wait (owner reply, hold, visit, move-in) is stated in hours
   or minutes and is visible where the student is looking.
5. **The owner's accuracy is the product's accuracy.** Keep owner work down to a few taps per day.

## Accessibility & Inclusion

No formal standard was recorded. Incumbent practice: 48 px minimum touch targets, every icon-only
control carries an `accessibilityLabel`, buttons/tabs/chips expose `accessibilityRole` and
`accessibilityState`, body text never below 12 px, and colour is never the only signal (selected
chips also show a check, errors also carry text). Keep these when extending.
