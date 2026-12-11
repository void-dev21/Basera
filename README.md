# Basera

Hostel bed-finder for FAST students. React Native (Expo, TypeScript) + Supabase backend.

Students sign in with their `@nu.edu.pk` email, search for beds (solo or as a group), request them,
and get a 48-hour hold once the hostel owner accepts. Owners use the same app in owner mode.

## 1. Set up Supabase (about 15 minutes)

1. Create a free project at supabase.com.
2. **SQL editor** → paste and run `supabase/migrations/001_schema.sql`, then
   `002_owner_system.sql`, `003_features.sql`, then `004_multiple_hostels.sql` and `005_group_codes.sql` (in that order).
3. Edit the owner emails in `supabase/seed.sql` (use real emails the owners can receive a code on), then run it.
   This creates sample hostels, rooms and beds. Replace them with real data later (Table editor).
4. **Authentication → Emails → Magic link** template: make sure the body contains the code, e.g.
   `Your Basera code is {{ .Token }}`. Under **Authentication → Providers → Email**, set OTP length to 6.
5. **Database → Extensions**: enable `pg_cron`. Then in the SQL editor run:
   ```sql
   select cron.schedule('basera-expire-holds', '* * * * *', 'select public.expire_holds()');
   ```
   This releases expired holds and queues "ending soon" reminders every minute.
6. **Project Settings → API**: copy the Project URL and the `anon` key.

## 2. Run the app

```bash
cp .env.example .env     # paste the URL and anon key
npm install
npx expo install --fix
npm run test:matching    # optional: unit tests for the matching logic
npx expo start --clear
```

Sign in with a `24p-XXXX@nu.edu.pk` email to be a student, or an email you listed in `owner_allowlist`
to be an owner. Any other email is rejected by the database.

## 3. Demo data for testing (optional)

Run `supabase/seed_demo.sql` in the SQL editor (after the five migrations) to get 7 hostels,
16 rooms, holds in every state, reviews with ratings, favourites, reports, notifications and a
group with join code **4821**.

Every demo account uses the password **`BaseraDemo123!`**:

- Students: `seed.student1@nu.edu.pk` to `seed.student8@nu.edu.pk` (`student1` has the most data).
- Owners: `seed.owner1@basera.test` to `seed.owner7@basera.test`.

The file is safe to re-run; it only replaces its own `seed.` data. To remove it later, run
`supabase/seed_demo_cleanup.sql`. Never run these files on a real/production database.

## 4. Build the APK on GitHub

Add two repository secrets (Settings → Secrets and variables → Actions):
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Push to `main`; download **basera-apk**
from the finished run. The build fails early with a clear message if the secrets are missing.

## 5. Push notifications (optional, needs extra setup)

In-app alerts and live updates work without this. For phone push notifications:

1. Deploy `supabase/functions/send-notifications` (`supabase functions deploy send-notifications`).
2. **Database → Webhooks**: new webhook on `INSERT` into `public.notifications` → that function.
3. Android push needs a Firebase (FCM) credential uploaded to Expo (EAS), and an EAS project id in `app.json`
   (`extra.eas.projectId`). Without it the app simply skips push registration.

## How it works

- **Holds can't be double-booked.** `request_beds` locks the free beds inside the database; if two
  students race for the same bed, one gets "Another student booked one of those beds".
- **Flow:** student requests → beds are held pending (owner has 12 h) → owner accepts → 48 h hold
  (visit slot, then move-in) → or it expires / is released and the beds go back on the market.
- **Security:** row-level security on every table. Students see only their own holds and profile;
  owners see only requests for their own hostels; nobody can change another user's data or their own role.
- **Matching** (`src/lib/matching.ts`): single room for the whole group first, then two rooms on the same
  floor / same hostel / nearby hostels, ranked by your price, distance and facilities sliders.

## Added in the feature pack (`003_features.sql`)

- **Boys / girls / mixed** setting on hostels, a hostel-type filter in search, and a gender
  field on the student profile used for roommate matching.
- **Photos**: owners upload up to 6 room photos from their phone. `003` creates the public
  `room-photos` Storage bucket and its access rules automatically.
- **Reviews**: students who moved in can rate a hostel 1–5 with a comment; ratings show on the
  room page and in the owner's room list.
- **Report a listing** from the room page; reports go to the Basera team.
- **Saved hostels**: tap the heart on a result (also shown on Home).
- **Compare two options** side by side from the results screen.
- **Real group codes**: creating a group returns a 6-digit code; friends enter it under
  “Have a group code?” and join the same group (`005_group_codes.sql`; older 4-digit groups still work).
- **Multiple hostels per owner**: an owner account can add and switch between several hostels,
  each with its own rooms and requests (`004_multiple_hostels.sql`).
- **Roommate matching**: rooms are scored against the sleep/study/smoking answers of students
  already living there.
- **Address** on the room page with an “Open in Maps” link; the owner's **phone** (call or
  WhatsApp) appears once a request is accepted.
- Move-in checklist and notes are now stored with the hold.
- Fixed: a removed room number can be added again, and changing key hostel details sends an
  approved hostel back for review.

## Known gaps

- In-app payments are not built (no payment gateway).
- Full hostel management (fees, staff, payroll) is not built.
- Language/Units/About in Settings are still placeholders.
- Icons are drawn stand-ins for the Figma glyphs (see `src/components/Icon.tsx`).

## Layout

```
App.tsx                      navigation, role-based screens, error screen
supabase/migrations          database schema, security rules, booking functions
supabase/seed.sql            sample hostels
supabase/functions           push notification sender
src/lib/                     supabase client, api calls, matching, push
src/state/AppContext.tsx     session, profile, holds, live updates, toasts
src/screens/                 Auth, Home, Search, Booking, Account, Owner
```

## Troubleshooting

**"Could not load your account"** – you are signed in but have no row in `profiles` (the account was created
before the schema/trigger existed). Backfill it in the SQL editor:

```sql
insert into public.profiles (id, email, role, roll_no)
select u.id, lower(u.email),
       case when exists (select 1 from owner_allowlist o where lower(o.email) = lower(u.email))
            then 'owner'::user_role else 'student'::user_role end,
       case when not exists (select 1 from owner_allowlist o where lower(o.email) = lower(u.email))
            then upper(split_part(lower(u.email), '@', 1)) end
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);
```

**"permission denied for table ..."** – the API role was never granted access to the tables. Run the
`grants` section at the bottom of `supabase/migrations/001_schema.sql` (everything under "-- grants").

**Stuck on "Welcome to Basera" (Continue does nothing)** – the profile update is blocked. The screen now shows the
database error. Check the update policy and column grants:
```sql
select policyname, cmd from pg_policies where tablename = 'profiles';
select column_name from information_schema.column_privileges
 where table_name = 'profiles' and grantee = 'authenticated' and privilege_type = 'UPDATE';
```
You should see `profiles_update_own` (UPDATE) and `full_name` among the columns.

## Hostel owners

Owners use the same app. On the first screen tap **I own a hostel**, enter any email, and sign in with the emailed code.

1. Run `supabase/migrations/002_owner_system.sql` and `003_features.sql` in the Supabase SQL editor (once, after 001).
2. The owner taps **Set up hostel** (name, walk minutes), then **Add a room** (number, floor, price, beds, facilities).
3. New hostels are hidden from students until you approve them:
   `update public.hostels set verified = true where name = 'Their Hostel Name';`
   (Emails already in `owner_allowlist` are approved automatically.)
4. Owners answer requests on the Requests tab and keep free beds accurate on the Hostel tab.

An existing account that signed in as a student can be converted:
`update public.profiles set role = 'owner' where email = 'owner@example.com';` then log out and in.

Sliders now use the native `@react-native-community/slider`; run `npm install` (or `npx expo install --fix`) and `npx expo start --clear`.

## Connection feedback

All Supabase requests go through `src/lib/network.ts`: a thin progress bar appears at the top of the screen while the app is waiting, a "Slow connection" notice appears after 4 seconds, a "No internet" notice appears when a request fails, and requests give up after 30 seconds with a clear message. Any button whose label ends in "…" (Saving…, Sending code…) shows a spinner and is disabled.

## Signing in without email (temporary)

While email sending is not working, `src/config.ts` has `EMAIL_CODES_ENABLED = false`: the app uses email + password and sends no email. In Supabase go to Authentication > Providers > Email and switch **Confirm email** OFF. New emails are created on first sign-in; the same rules still apply (students need @nu.edu.pk, owners tick "I own a hostel"). When SMTP works, set it back to `true`.

## Blocking students (`006_block_students.sql`)

Run `006_block_students.sql` after 005. Owners get a **Block this student** button on each request
(pending or held). Blocking declines that student's open requests at that hostel, frees the beds, and
stops new requests to that hostel (the student sees "This hostel is not accepting requests from you").
Blocked students are listed at the bottom of the Requests screen with an **Unblock** button. A block applies
to the hostel the request was for, not to all of an owner's hostels.

## Visual design (Soft UI)

The app uses a Soft UI look: raised white cards and controls with restrained shadows, recessed input fields,
teal for action and selection, amber only for urgency. All tokens (`shadow`, `raised`, `sunken`, `radius`) live
in `src/theme.ts`; shared pieces (`Button`, `Card`, `Chip`, `Input`, `Dialog`, `Avatar`, `EmptyNote`, `BottomNav`)
live in `src/components/ui.tsx`. See `DESIGN.md` for the rules.

## Motion and haptics

Press springs, staggered entrances, a sliding segmented control, animated tabs, dialogs and toasts, and light
haptics. Haptics use `expo-haptics`, a new dependency: run `npm install` (or `npx expo install --fix`) after updating.
The rules are in the Motion section of `DESIGN.md`.
