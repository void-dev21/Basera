# Basera

Hostel bed-finder for FAST students. React Native (Expo, TypeScript), built from the
Figma prototype `24P_0621_basera_prototype`.

## Run

```bash
npm install
npx expo install --fix   # aligns package versions with your Expo SDK
npx expo start           # press i / a, or scan the QR code with Expo Go
```

## Flow

Onboarding → Verify email → Home → Search (group or solo) → Invite friends (group only)
→ Loading → Options (or No exact match) → Room detail → Request beds
→ Beds held / Request failed → Book visit slot → Confirm move-in / Release beds.
Bottom tabs: Home, Search, Holds, Profile (+ Settings).

## Status: prototype with mock data

- All data lives in `src/data.ts` (rooms, prices, holds). No backend yet.
- Email check only requires `@nu.edu.pk`; any 6-digit code verifies.
- Mock owner response: "Al-Noor Hostel, Room 12" (Best match) accepts; the other two
  options fail with "Another student booked bed 3" so the error screen is reachable.
- Icons and illustrations are hand-drawn SVG stand-ins (`src/components/Icon.tsx`),
  because Figma's asset host was not reachable when the app was generated. Export the
  real glyphs from Figma and swap them in if you need pixel parity.
- Toast wording for events the design didn't spell out ("Visit booked", "Link copied",
  "Move-in confirmed", etc.) is a guess.
- Not built in the prototype either: Past groups, Edit profile, Language/Units/About.

## Layout

```
App.tsx                  navigation + fonts
src/theme.ts             Basera/* tokens from Figma variables
src/data.ts              mock data + option matching
src/state/AppContext.tsx shared state, toast, release-beds dialog
src/components/          Icon, ui (Button, Chip, Slider, BottomNav, ...)
src/screens/             Auth, Home, Search (search/invite/loading/options/empty),
                         Booking (room/hold/failed/visit/move-in), Account (holds/profile/settings)
```
