---
name: Basera
description: Bed-finder for FAST students — warm cream, deep teal, one amber for urgency.
colors:
  teal: "#14574F"
  teal-tint: "#E6EFED"
  cream: "#F7F4EE"
  white: "#FFFFFF"
  ink: "#1E2A28"
  secondary: "#5D6764"
  divider: "#E3E5E3"
  amber: "#F2A23A"
  bed-border: "#B6D6CF"
  sunken: "#EEE9DF"
  sunken-edge: "#DDD6C8"
typography:
  title:
    fontFamily: "Inter_700Bold"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: "36px"
  heading:
    fontFamily: "Inter_600SemiBold"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: "28px"
  action:
    fontFamily: "Inter_600SemiBold"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "24px"
  label:
    fontFamily: "Inter_500Medium"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "20px"
  body:
    fontFamily: "Inter_400Regular"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  body-sm:
    fontFamily: "Inter_400Regular"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  caption:
    fontFamily: "Inter_400Regular"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
  caption-medium:
    fontFamily: "Inter_500Medium"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
rounded:
  card: "18px"
  pill: "28px"
  small: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  pad: "24px"
components:
  button-primary:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.white}"
    typography: "{typography.action}"
    rounded: "{rounded.pill}"
    height: "56px"
    padding: "0 24px"
  button-secondary:
    backgroundColor: "{colors.white}"
    textColor: "{colors.teal}"
    typography: "{typography.action}"
    rounded: "{rounded.pill}"
    height: "56px"
  button-text:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.teal}"
    typography: "{typography.action}"
    rounded: "{rounded.pill}"
    height: "44px"
  chip-default:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "48px"
  chip-selected:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.white}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "48px"
  card:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
  badge:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    typography: "{typography.caption-medium}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.card}"
    height: "56px"
    padding: "0 16px"
  bottom-nav:
    backgroundColor: "{colors.white}"
    textColor: "{colors.secondary}"
    typography: "{typography.caption}"
    height: "80px"
---

# Design System: Basera

## Overview

**Creative North Star: "The Boarding-House Ledger"**

The room you get when you sign for a bed: paper-warm, plainly written, ruled by hand. Every
surface is cream or white, every separation is a single hairline, and the only strong colour is
the ink used to write things down. Nothing floats, nothing glows. This is not a marketplace
trying to look exciting; it is a ledger that happens to be on your phone, and it earns trust by
being legible at a glance, outdoors, with one hand, on a slow connection.

The density is deliberate: students compare beds, rent and walking minutes in a list, so result
cards carry four lines of fact and no hero imagery. Warmth comes from the cream ground and the
teal's green cast, never from ornament — the only illustration is the line-art house in the logo
and three flat spot illustrations for success, error and empty.

Amber is rationed to one meaning: time is running out or attention is required now ("Waiting for
owner", "Best match" is teal, not amber). Its scarcity is what makes it read as urgency. The
system refuses the two habits of hostel apps: glossy stock photography and badge glitter.

**Key Characteristics:**
- Soft UI: cream ground, white raised cards with a restrained ambient shadow, recessed (sunken) input fields, and no heavy borders.
- One accent (deep teal) for structure and action; one alarm colour (amber) for time pressure.
- Two radii: 18 px for containers, fully round pills (28 px) for anything you press.
- 24 px page padding with a 16 px vertical rhythm; nothing sits closer than 8 px.
- Inter at four weights, 28 px down to 12 px, sentence case, no letter-spacing games.
- Fact-first cards: name, place, price per bed, walk time, free beds, one action.

## Colors

Warm paper, deep green ink, a single amber signal. The palette is four neutrals and two
instruments; there is no decorative third hue, and adding one breaks the system.

### Primary

- **Ledger Teal** (#14574F): every primary button, selected chip, active tab, slider track, icon
  stroke, and every heading that must be acted on. The only saturated colour on most screens.
  Used for structure (icons, emphasis borders) as much as for action.
- **Mint Wash** (#E6EFED): teal at 10%, for the round icon buttons in the Home header and
  unfilled-state fills. Never carries text below 14 px.

### Secondary

- **Signal Amber** (#F2A23A): badges that mean "your move" or "clock is running" — Waiting for
  owner, Best match, hold countdown — plus the error illustration disc and the input error
  border. Text on it is Ink, never white.

### Neutral

- **Paper Cream** (#F7F4EE): the app ground (status bar, every screen), and the fill behind text
  buttons. Not a card colour.
- **Chalk** (#FFFFFF): cards, inputs, chips, the bottom bar — anything that holds content.
- **Pen Ink** (#1E2A28): all primary text and the interior of spot illustrations. Slightly green,
  never pure black.
- **Faded Ink** (#5D6764): supporting lines, placeholder text, unselected tab labels, secondary
  icons. On cream this is the floor of legibility; do not lighten it further.
- **Ruled Line** (#E3E5E3): the 1 px border on every card, input and chip, and the disabled button
  fill. It is the only separator in the system.
- **Bed Outline** (#B6D6CF): reserved for bed-availability drawing; nothing else.

### Named Rules

**The Two-Instrument Rule.** Teal and amber are instruments, not decoration: teal means "this is
the path", amber means "this is time-critical". If a new surface needs a third accent, the
surface is wrong, not the palette.

**The Cream Is Ground Rule.** Cream is the page; white is content. Never reverse them, never put a
white page behind cream cards.

## Typography

**Display Font:** Inter (400 / 500 / 600 / 700, via `@expo-google-fonts/inter`)
**Body Font:** Inter
**Label Font:** Inter Medium

**Character:** A neutral grotesque doing quiet work. The scale is tight (12–28 px) and relies on
weight, not size, to rank things: semibold for what you read first, regular for what explains it.
There is no display face, no italic, no uppercase, no tracked-out label — the voice is spoken
plainly, in sentence case, like a note left for you at the desk.

### Hierarchy

- **Title** (700, 28/36): screen-level greeting and one-word screen names ("Hi Ali", "Basera").
  One per screen, at most.
- **Heading** (600, 20/28): section headers inside a scroll ("Your holds", "Saved hostels") and
  first-run screen titles ("Welcome to Basera").
- **Action** (600, 16/24): the line you would tap — result title, hold title, button label, field
  group label ("Must-have facilities").
- **Label** (500, 14/20): control labels with values ("Budget per bed: Rs 14,000"), prices in
  result cards, chip text, slider row names.
- **Body** (400, 16/24): explanatory prose — onboarding subtitle, "We sent a 6-digit code to…",
  dialog body. Keep to 2–3 lines; at 320 px wide this is ~34 characters per line.
- **Body small** (400, 14/20): the supporting line under an action ("Add friends, find beds
  together", "12 min walk"), secondary meta in cards.
- **Caption** (400, 12/16) and **Caption medium** (500, 12/16): tab labels, badge text, result
  meta ("5 · 4 confirmed"), footnotes. Never interactive targets and never the only place a
  decision-critical fact appears.

### Named Rules

**The Two-Weight Rule.** A single block uses at most two weights — one semibold line to lead, one
regular line to explain. Three weights in one card reads as noise.

**The 12 px Floor.** Nothing ships below 12 px. Captions carry metadata; actions never sit at
caption size.

**The Sentence-Case Rule.** Titles and labels are sentence case with no letter-spacing. Uppercase
is reserved for the "Rs" currency code and two-letter list separators.

## Layout

A single column, 360 px and up, portrait, safe-area inset top and bottom, with a fixed **24 px**
horizontal padding (`PAD`) on every screen, header, footer and scroll container. Content scroll
starts at 16 px below the header. The vertical rhythm is **16 px** between blocks (cards, sections,
field groups), **8 px** between a label and its control or between two stacked buttons, **4 px**
inside a text stack (title → subtitle → meta), and **12 px** in dense list rows.

Anatomy of a task screen: `Header` (min 56 px, 48 px icon buttons) → scrolling content (24 px pad,
16 px gaps) → `Footer` (24 px pad, 8 px gap) holding the one primary action as a full-width 56 px
pill, with a text-variant escape hatch ("Skip for now") under it. Lists of results use cards at
16 px gap and no dividers between them; empty sections are a single cream-on-divider block,
16 px tall, with one centred 14 px line — never an illustration inside a scroll.

All screens are fixed to the light theme (`userInterfaceStyle: light`); there is no dark mode, and
none should be improvised.

## Elevation & Depth

Basera uses **Soft UI**: depth is gentle and realistic, never decorative. Shadows share one warm-ink
colour (`#3B3A33`) and come in four levels, defined once in `src/theme.ts` (`shadow`). iOS uses the
`shadow*` props; Android uses `elevation`.

| Token | Use | iOS opacity / blur / offset |
| --- | --- | --- |
| `shadow.soft` | cards, raised controls, secondary buttons, avatars | 0.08 / 12 / 4 |
| `shadow.lift` | primary buttons, selected chips, dialogs, toasts | 0.14 / 14 / 6 |
| `shadow.press` | a primary button while it is pressed | 0.05 / 5 / 1 |
| `shadow.up` | the bottom navigation bar (casts upward) | 0.07 / 12 / -4 |

Two surface helpers sit on top of these:

- `raised` — white, `shadow.soft`, no border. Stepper buttons, icon buttons, unselected chips, bed tiles.
- `sunken` — `#EEE9DF` with a 1 px `#DDD6C8` edge and a slightly darker top edge, which reads as an inner
  shadow. Inputs, empty-state notes, skeleton blocks, the segmented-control track.

Pressed feedback: buttons scale to 0.98 and drop to `shadow.press`; cards scale to 0.99.
The best-match result card is the one card allowed a border (1.5 px teal) on top of its shadow.

### Named Rules

**The Restraint Rule.** Not everything floats. Page sections, list rows inside a card, text and
headings sit flat on the cream ground. Only things you press, and the containers that hold content,
are raised; only things you type into are sunken.

**The One-Shadow Rule.** Use the `shadow` tokens. Never write a new shadow, a coloured glow, a
gradient, or a blurred/glass surface in a screen file.

## Motion

Motion is physical and quick: springs for things you touch, a short ease-out for things that arrive.
Everything uses the core `Animated` API with the native driver, so it stays at 60 fps. The primitives live in
`src/components/ui.tsx`; haptics live in `src/lib/feel.ts` (`expo-haptics`).

| Moment | Behaviour |
| --- | --- |
| Press (buttons, chips, cards, icon buttons, tabs) | spring to 0.92–0.985 scale on touch, back with a small overshoot; a light selection haptic on press |
| Card / list entrance (`Card`, `Enter`) | fade + rise 16 px over 420 ms, ease-out; items that appear together stagger 55 ms apart (max 8) |
| Segmented control | the teal thumb slides between options on a spring |
| Bottom nav | the soft-teal pill scales in behind the active icon; the icon row sinks slightly when pressed |
| Dialog | scale 0.92 → 1 and rise 12 px on a spring over a fading scrim |
| Toast | springs down from the top; a success or warning haptic fires with it |
| Illustrations (logo, tick, alert, empty art) | `Pop`: scale 0.7 → 1 with overshoot |
| Screen changes | native stack slide from right, 280 ms (fade for tab switches and results) |
| Owner request list | rows slide into place when one is answered or blocked (`LayoutAnimation`) |
| Loading | a soft light band sweeps across the skeleton blocks |

### Named Rules

**The Quiet Motion Rule.** Motion confirms an action or reveals content; it never loops for decoration
(only loading indicators repeat). Nothing animates longer than 450 ms, nothing blocks input, and a
screen never waits for an animation before it can be used.

## Shapes

Two radii and one exception. **18 px** (`radius.card`) for containers that hold content — cards,
inputs, OTP boxes, the +/- stepper buttons, the 96 px skeleton blocks, the photo thumbnail. **Fully
round** (`radius.pill`, 28 px) for anything that is pressed or reads as a token — buttons, chips,
badges, tab highlights, icon buttons (48 px circle), avatars. The one exception is the 22 px
compare checkbox at 6 px radius: a nested control borrows a smaller radius so it does not look
like a pill inside a pill.

Every shape is closed and unclipped; nothing bleeds past the 24 px gutter, no card overlaps
another, no image escapes its corner. Containers carry no border by default; the only strokes are the sunken edge on
inputs, the 1.5 px teal best-match outline, and the 2 px active OTP box and compare checkbox (state, not structure).

## Components

### Buttons

- **Shape:** full-width pill (28 px), 56 px tall by default (never under 48 px); icon+label row centred with an 8 px gap.
- **Primary:** Ledger Teal fill, Chalk text at `action` (16/600), `shadow.lift`. One per screen, in the footer.
- **Secondary:** soft-teal (`#E6EFED`) fill, `shadow.soft`, teal text — for the honest alternative ("Log out",
  "Join", "I'm a student"). Never use it beside a primary at equal weight unless the screen is a
  genuine either/or.
- **Text:** transparent fill on cream, teal text, 44 px tall, no border — for the escape hatch
  ("Skip for now", "Resend code", "I own a hostel"). Bottom of first-run screens only.
- **Pressed:** scale 0.98, opacity 0.92, shadow drops to `shadow.press`. **Disabled:** sunken fill with
  Faded Ink text and no shadow.
- **Loading:** a 16 px ActivityIndicator in the button's text colour, left of the label, and the
  label itself ends in "…" ("Saving…", "Sending code…"). The button is disabled while loading;
  the UI test is that every label ending in an ellipsis is a running action.
- **Sizing variants used in place:** 48 px tall with an 80–88 px fixed width for an inline action
  inside a card (Visit, Join).

### Chips

- **Style:** equally wide in a row (`flex: 1`), 48 px tall, pill. Unselected: `raised` (white, soft
  shadow, no border), Ink text at `label`. Selected: teal fill with `shadow.lift`, Chalk text, plus a 16 px white check mark.
- **State:** the check is the non-colour signal — never drop it. Rows are at most three chips;
  facilities wrap into two rows of two and three, each row 8 px apart. Chips are toggles, not
  navigation: they never open a screen.
- **Segmented control:** a 216 px fixed track in Ruled Line, 56 px tall with 48 px segments, 4 px inset and 8 px gap, one
  selected segment in teal. It fits two short words only; anything longer uses chips.

### Cards / Containers

- **Corner Style:** 18 px, Chalk fill, no border, 16 px internal padding.
- **Shadow Strategy:** `shadow.soft` (see Elevation).
- **Structure:** rows are flex with a 16 px gap; text stacks gap 4 px; the result card is
  168 px tall (192 px when it carries the Best-match badge) and always ends with a
  space-between row: reason on the left (`captionMedium`, teal), "Open →" on the right. The whole
  card is the target; nested targets (heart, compare, Visit) sit in 40–48 px hit areas and swallow
  their own press.
- **Emphasis:** a 1.5 px teal outline for the best match or the selected item; nothing else changes.

### Dialogs, Avatar, Empty notes

- **Dialog** (`Dialog` in `ui.tsx`): the one centred modal for confirmations and short forms. Cream surface,
  24 px radius, `shadow.lift`, 24 px padding, a 40% ink scrim; tapping the scrim closes it.
- **Avatar:** soft-teal disc with the person's initials (teal `heading`), `shadow.soft`.
- **Empty note** (`EmptyNote`): a sunken box with one centred `bodySm` line.

### Inputs / Fields

- **Style:** the shared `Input` component: `sunken` surface, 56 px tall (104 px multiline), 18 px radius,
  16 px horizontal padding, 16 px regular Inter, placeholder in Faded Ink. One field per line with an 8 px gap.
- **Focus:** the field turns white with a teal border.
- **Disabled:** 60% opacity and not editable.
- **Error:** swap the border to Signal Amber and keep the field's text; the message is a 12 px
  caption under the field, in Faded Ink, so the copy must carry the meaning ("Enter your
  university email"), not the colour.
- **OTP:** six 56 px sunken boxes at 18 px radius; the next empty box is white, raised, with a 2 px teal border; hidden input
  overlaid on the row, digits set at `heading`.
- **Steppers:** 48 px square, 18 px radius, `raised`, a +/- icon, with the value in a
  matching 48 px box between them.

### Navigation

- **Header:** min 56 px, 24 px pad, 8 px gap. A 48 px Home icon button (Mint Wash fill on Home,
  bare elsewhere), an optional back button, then the screen title at `heading`; a trailing 48 px
  icon slot for one utility action (filter, profile). Home is present by default on task screens —
  the app is shallow and a stuck user must always get out.
- **Bottom nav:** 80 px Chalk bar with 24 px top corners and `shadow.up`, 3–4 equal tabs, 64 px each, 24 px icon
  over a 12 px caption (selected: soft-teal pill behind the icon, medium weight, teal; otherwise regular, Faded Ink). Tabs
  switch root screens with a fade, not a slide. Top-level screens only — never inside a flow.
- **Flow screens** (booking, detail, owner edit) hide the bottom bar and rely on Header + Footer.

### Signature Components

**Result card.** The product's real signature: a white ledger line for one option. Best-match badge
top-left in amber; heart and compare checkbox top-right in 40 px targets; then title (`action`),
location (`bodySm`, Faded Ink), price per bed and walk time (`label`), free-bed and confirmation
meta in 12 px, and a footer row pairing the reason it matched with "Open →" in teal. Everything on
it is a fact the database knows; nothing is invented to fill space.

**Hold countdown.** A Hold card on Home: hostel and room, "2 beds held", and one amber badge whose
text is either "Waiting for owner" or the remaining time (`timeLeft`). When the hold is accepted,
an 80 × 48 "Visit" pill appears on the right of the card. Time pressure is never a colourless
sentence.

**Status illustrations.** Logo (104 px line-art house), SuccessTick (112 px teal disc, white check),
ErrorAlert (88 px amber disc, ink exclamation), EmptyArt (128 × 72 teal magnifier with a grey
calendar). Flat, two-colour, no gradients, no drop shadow, used centred on success/failure/empty
screens only — never inline in a list.

**Skeleton.** Three 96 px sunken blocks at 18 px radius, pulsing opacity 0.5 → 1 over 700 ms,
16 px apart, with a 14 px line under them ("Checking free beds with owners"). Search never shows a
spinner on a blank page.

## Do's and Don'ts

### Do:

- **Do** keep 24 px page padding, 16 px block rhythm, 8 px label-to-control gap, 4 px text stacks.
- **Do** put one primary action in the footer, full width, 56 px, and the escape hatch beneath it as
  a text button.
- **Do** state time and money exactly, in the units the student uses: "48 h", "12 min walk",
  "Rs 14,000/person".
- **Do** use the Semibold-plus-Regular pair to rank a block, and let colour do the rest.
- **Do** signal selection twice — teal fill *and* a check — and show errors as text, not colour.
- **Do** write labels in sentence case and keep every tap target at 48 × 48 px or larger.

### Don't:

- **Don't** add gradients, glows, glass, or blurred surfaces, and don't invent shadows: use the `shadow` tokens.
- **Don't** make every block a floating card; headings and plain text stay flat.
- **Don't** introduce new colours, greys, or a dark theme; the six neutrals and two instruments are
  the whole palette.
- **Don't** use amber for anything that is not time-critical or an error.
- **Don't** put imagery — stock photos, icons, illustrations — inside list rows; a result card is
  text and one badge.
- **Don't** add a third radius; pressable = pill (28 px), container = 18 px.
- **Don't** set text below 12 px, in uppercase, italic, or with letter-spacing.
- **Don't** show a bare spinner on an empty screen; use the skeleton.
- **Don't** promise payments, fees, or the Settings placeholders (Language, Units, About).
