# Home hero redesign: "one full-screen photo"

Date: 19 December 2026. Status: design, awaiting approval. Replaces the hero of
`2026-12-15-hero-collage-walk-design.md` ("collage, then step inside").

## Intent

The user pasted a generic brief for a five-star hotel hero (brand "AURELLE": a full-screen resort photo darkened on
the left, a large serif heading with a gold second line, two buttons with arrows, a floating ivory booking panel at
the foot, a navbar clear over the photo that turns ivory on scroll, a coordinated entrance animation, parallax). They
want the home page's first screen to feel like a premium hotel's, in Hotel Ganga Imperial's own identity.

Two directions were mocked up with the hotel's real photos (scratchpad brainstorm session,
`hero-directions.html`): A kept the collage walk and borrowed the brief's polish; B replaced it with one full-screen
photo. **The user picked B**, as mocked up, and asked for it to be built **together with the ivory navbar**
(`2026-12-19-navbar-ivory-design.md`), coordinated with the session that owns that navbar.

## Goals

- The first screen is one photograph, the hotel's night facade, edge to edge, with the welcome on its darkened left
  and the dates panel floating at its foot: a premium hotel's opening, not a template's.
- The navbar sits clear over the photo at the top of the home page and turns ivory once the page scrolls.
- A short, coordinated entrance (photo, heading line by line, lede, buttons, panel) and a gentle parallax, in CSS.
- The dates panel looks finished (icons, separators, an ivory surface) and also asks for the number of rooms.
- Nothing works worse than today: the dates panel still works without JavaScript, the phone bar's one-filled-button
  rule holds, keyboard and screen-reader use, reduced motion, print, larger browser fonts, the dark theme.

## Non-goals

- The brief's brand, copy, palette, fonts, 14px corners and Framer Motion. The hotel's name, today's approved wording
  (`wording-decisions-dec17`), the site's colours (sandstone ≈ ivory, brass ≈ champagne), Fraunces + Mulish and the
  site's 2px/4px radii stay.
- Any photo the hotel doesn't have (pool, resort, stock). Only `PHOTOS.exterior`.
- The rest of the home page (partner strip, offers, rooms, services…), which stays as it is.
- The navbar's own design: it follows the navbar spec. This document only adds what the hero needs from it (below).

## Anti-goals (a failure even if it works)

- Wording that promises a booking or availability ("Book your stay", "Check availability"). The panel's button stays
  "See rates"; the navbar's stays the page's request label.
- Any claim the hotel hasn't confirmed, or a price in the opening (the price shows in the Rooms section below).
- Text over the photo that fails contrast (WCAG AA: 4.5:1 for body text, 3:1 for the large heading), anywhere on the
  photo it can land at any width.
- The welcome and the panel overlapping, or the welcome sliding under the navbar, at any window size or font size.
- A slower first paint: the photo is the page's largest paint and must not start invisible (no opacity fade on it).
- Animating layout, or anything looping (the site's motion rules).

## Constraints

- Next.js 16.4, React 19.3, Tailwind v4 with the site's tokens (`app.css`), shadcn components in `src/components/ui`.
  `Hero` stays a server component; `StayBar` stays the one client piece, a plain GET form to `/book`.
- Motion lives in `src/app/motion.css` with its rules: only transform, opacity, clip-path, filter, colour, shadow
  animate; gated on `prefers-reduced-motion: no-preference`; hover on `(hover: hover)`; content visible without
  JavaScript and in print.
- One filled button per view (`data-reserve-cta`): "See rates" is the hero's only filled button; the phone bar's
  request button steps aside while it is fully on screen (`MobileBar`, unchanged).
- The photo is small: `image-43.jpeg` is 1020×850 (6:5). Full screen on a 1440–1920px window it is upscaled 1.4–1.9×
  and looks soft. The user accepted this for now; a high-resolution facade photo is requested from the hotel.
- `/book` already reads `?rooms=` (`prefillFromLink()`: 1–10), so the Rooms field needs no change there.
- Before calling it done: lint, `tsc --noEmit`, `format:check`, unit tests, build and `test:e2e` (the home page and
  the navbar change).

## Approaches

1. **CSS only, rewriting `Hero.tsx` in place (picked).** A server component, entrance and parallax in `motion.css`
   built from its existing pieces (`m-enter*`, `.m-parallax`, `m-dusk`-style photo opening), `StayBar` restyled.
2. **Framer Motion, as the brief names.** Rejected: about 35–40 KB more JavaScript on every page, a client component
   for the hero (later first paint), and a second animation system beside `motion.css`. The navbar spec rejected it
   for the same reasons, and the user chose CSS there.
3. **Keep the walk's code beside the new hero.** Rejected: dead weight, and its e2e tests would need upkeep for
   nothing.

## The design

### Layout

**At every width, the photo starts at the very top of the page, under the navbar.** The section pulls itself up by
the header's box in the flow (`-mt-(--header-top-h)`, Tailwind `h-header-top`'s token: 88px above 900px, 64px at
≤900px) and pads its content down by the same amount, so the navbar lies over the photo while the page's flow is
unchanged everywhere else. (Not `--header-h`: that is the bar's visible height once scrolled, 72px.)

**From 901px (`md:`), the photo covers the whole section:**

- The section is at least one screen tall, `max(100svh, 640px)`.
- Inside, a column: the welcome, vertically centred in the space left over (`flex-1`, `items-center`, left-aligned,
  at most about 740px wide); then the dates panel at the foot (about 40px above the section's bottom edge). Both sit
  in the page's `Container`, so the welcome and the panel share the same left edge at every width (the panel takes
  the container's full width). Because it is a column, not absolute positions, the welcome and
  the panel can never overlap: on a short window or with a large font the section grows taller instead.
- A scroll cue on the right, just above the panel: the word "Scroll" set vertically in small spaced capitals with a
  short line under it. Hidden from assistive technology; hidden below 901px and in print.

**At ≤900px (phones and portrait tablets), the photo fills the first screen and the panel follows it:**

- The photo area is the whole screen above the phone bar, `calc(100svh - var(--bar-h))`, counted from the top of
  the page (the 64px navbar lies over its top), and the welcome sits at its foot (bottom-aligned, in the page's
  `Container`).
- The dates panel follows in a band on the page colour, straight after the photo, inside the same section (so the
  partner strip still starts after the hero).

### The photo

- `PHOTOS.exterior` through `next/image`, `fill`, `object-cover`, preloaded and eager as today, with today's
  descriptive alt text. Focus about 50% 55% so the lit sign and the entrance stay in frame; the builder tunes the
  phone crop (a portrait crop shows the middle of the sign; that is accepted).
- Shade (decorative, `aria-hidden`), stacked: dark from the left (night-deep at about 93% → 80% at 36% → 30% at 62% →
  clear by 82%), a light darkening at the top for the navbar, and a darkening at the foot behind the panel. At ≤900px
  one gradient from the foot instead (dark under the welcome, lighter above, slightly darker again at the top). The
  builder checks contrast of every text over its darkest and lightest possible background and darkens the stops if
  needed.
- The photo and the welcome are a `.night` panel (the same in both themes). The panel is not: it follows the page's
  theme (ivory in the light theme, the dark card in the dark theme).

### The welcome

Today's approved content and structure, restyled:

- **Small line:** "Varanasi, Uttar Pradesh", led by a decorative ✦ (`aria-hidden`), in small spaced capitals through
  CSS (the source stays sentence case), in light brass.
- **Heading (h1, `id="hero-title"`):** "A warm welcome" / "in Sarnath" on two lines, Fraunces light, the second line
  in italic champagne (the brass family, lightened enough to pass 3:1 over the photo). Each line is its own mask for
  the entrance. The h1's text stays exactly "A warm welcome in Sarnath" (a space between the line spans). Size: a new
  display step above `text-5xl`, used only here, about 46px on a phone growing to about 88px on a wide screen.
- **Lede (`.hero-lede`, unchanged text):** "Four room types, the Triveni Multi-Cuisine Restaurant and banquet halls
  for weddings and events, all under one roof." (built from data, as now), in night-ink at about 88%.
- **Two buttons:** "Explore our rooms" → `/rooms` (outlined, light border on the photo) and "Plan a banquet" →
  `/banquet` (a text link with an underline), the labels of the mockup the user picked. Not "Plan your banquet":
  that name already belongs to the banquet *request* button (`BANQUET_REQUEST` → `/book?type=banquet`) in the
  Events section of the same page, and two links with one name going to different places fail WCAG 2.4.4/3.2.4
  (and would break `navbar.spec.ts`'s locator for that button). Both carry the `arrow-right` icon, which nudges right on hover and
  focus (`.m-nudge`). Neither is filled. At ≤900px the outlined one is full width and the link sits under it.

**Leaves the hero:** the collage, the scroll walk (lobby and room stops and their captions), the check-in /
check-out / restaurant row (still in the FAQ teaser, the footer and Dining), the room list and "from" price (the
Rooms section right below shows both), "Compare our rooms" (replaced by "Explore our rooms"), and the tagline line
(the navbar now shows it under the hotel's name).

### The dates panel (`StayBar`)

- Same form, same behaviour: GET to `/book`, nothing required, check-in from today (hotel time), check-out suggested
  one night later, the limits it has today, `aria-label="Your dates"`, the `data-reserve-cta` "See rates" button.
- New **Rooms** select, `name="rooms"`, 1–10, default 1, after Guests.
- Look: the card surface, 4px corners, a soft deep shadow, no brass top edge. Each field: an icon (new `calendar`,
  `guests` and `bed` icons in `icon.tsx`, in the bronze/brass of the theme), a small spaced-capitals label above, the
  value below in a borderless native control. On hover a field's background warms slightly; keyboard focus keeps the
  site's focus ring. From 901px the four fields sit in one row with 1px separators and the button at the end; below,
  check-in and check-out each take a row, Guests and Rooms share one, and the button is full width.
- "See rates" keeps the filled `cta` look and gains the arrow icon.

### Motion (CSS, `motion.css` section 6)

The brief's order, compressed so the heading starts early (it is a large paint):

| Part | Entrance | When |
|---|---|---|
| Photo | scale 1.12 → 1 and brightness 0.45 → 1 over 2.5s (no opacity: it stays the first paint) | at once |
| Small line | fade up | 0ms |
| Heading | each line rises inside its mask (overflow hidden) | 100ms, 220ms |
| Lede | fade up | 350ms |
| Buttons | fade up, one after the other | 450ms, 550ms |
| Panel | slides up 30px and fades in | 650ms |
| Scroll cue | its line draws down once | 1.2s |

- Parallax: the photo drifts against the scroll with the existing `.m-parallax` (scroll-driven, so it stays still
  where unsupported), on a wrapper around the image so it doesn't fight the image's own entrance transform.
- Hover and focus: the buttons' existing background transitions and press, the arrows' nudge, the fields' warm-up.
- Reduced motion: nothing moves, everything shows at once. No JavaScript: everything shows (entrances are CSS).
- Delete the walk: app.css's `walk` variant, section 6's collage and walk rules and keyframes (`hero-*`), and
  `m-dusk` if nothing else uses it.

### What the hero needs from the navbar (owned by the navbar session)

Built by the session that owns `2026-12-19-navbar-ivory-design.md` (approved by the user on 19 December; plan
`docs/superpowers/plans/2026-12-19-navbar-ivory.md`) and agreed with it on 19 December:

- **`overlay` mode** (`<Header overlay />` → `HeaderBar overlay`), passed only by the home page. At the top the bar's
  row is `night bg-transparent`, so the site's tokens flip: night-ink text, the tagline in brass, the request button
  outlined in night ink. Once scrolled past 8px it is the normal ivory state. Side effect accepted: a dropdown opened
  at the very top of the home page shows as a night panel. (Approved by the user on 19 December; it lands in the
  navbar's Task 2 commit.)
- It applies at every width: the folded bar (≤1215px: wordmark, tagline, menu button) and the phone bar's 64px
  header (≤900px) are night ink over the photo too, because the photo lies under the header at every width.
- The navbar plan's test that opens Rooms on `/` at the top and expects the page's colours has to open it after
  scrolling, or on another page (navbar session; told on 19 December).
- **Header box:** an 88px box in the flow (`--header-top-h`; 64px at ≤900px), `pointer-events: none`, holding a
  background layer that fades in and rises 16px once scrolled and a 72px row that sits 8px low at the top and rises
  once scrolled (the bar shrinks 88 → 72px on scroll). At the top the whole box is clear, so the photo shows through
  all of it. `--header-h` stays the scrolled height (72px / 64px) for scroll padding and sticky offsets.
- The navbar's own entrance is not part of this work (the navbar spec doesn't animate it on load).

### Where it is built

- In a worktree, `.claude/worktrees/hero-photo`, on a branch `feat/hero-photo` based on the navbar session's
  `feat/navbar-ivory` (itself off `refactor/folder-structure`), once its Task 2 commit (the `overlay` prop and
  `--header-top-h`) exists. Never `git switch` in the main folder: other sessions share it.
- Its own pull request, stacked on the navbar's: rebased onto `feat/navbar-ivory` once the navbar's last task is
  committed (resolving `CLAUDE.md`, `motion.css` and `e2e/pages.spec.ts` there), then the full checks (lint, types,
  format, unit tests, build, e2e) run on `feat/hero-photo`. It never commits to the navbar's branch.
- Files: this work owns `Hero.tsx` (the navbar plan drops its one-line edit there), `StayBar.tsx`, `icon.tsx`
  (new icons), section 6 of `motion.css`, the `walk` variant in `app.css`, the home `page.tsx` (passing `overlay`),
  and the hero tests in `e2e/pages.spec.ts`. The navbar work also edits `e2e/pages.spec.ts` (the theme-choice test,
  a new footer-switch test): expect a small merge there.

### Print

The hero prints as the welcome and the panel without the shade or the scroll cue; no empty pages.

## Tests and docs

- `e2e/pages.spec.ts`: the walk's tests go (still hero, printing the walk, the walk itself, each stop, tabbing to the
  dates bar at the end of the walk, the scroll hint on a short laptop, the welcome under the navbar with a large
  font, phones' order). In their place:
  - on a 1280×800 window, the photo fills the first screen, the welcome is left of the centre and the panel is fully
    on screen at the foot, and the navbar lies over the photo;
  - on a phone, the photo fills the screen above the phone bar, the welcome is at its foot, the panel follows;
  - with a large browser font and on a short window, the welcome never overlaps the panel or slides under the navbar;
  - with reduced motion, every part is visible at once; printing produces no empty page;
  - the dates bar test expects `&rooms=1` in the URL (`/book?checkin=&checkout=&guests=3&rooms=1`);
  - the home page test keeps the h1 text and the lede, and the partner strip still starts after the hero.
- `e2e/navbar.spec.ts` (navbar session): the bar is clear over the home photo at the top and ivory after scrolling;
  the existing "the dates bar's and the events' own buttons stand in for the bar's request button" test still passes.
- `CLAUDE.md`: the Motion paragraph's hero description (and the `walk:` variant), the home dates bar mention, and the
  sentence "the dates bar comes up" are rewritten for the new hero.
- `2026-12-15-hero-collage-walk-design.md` gets a line at the top saying this document replaced it.

## Calls made for the user (open to correction)

- Night facade, as mocked up (the lobby and room photos were offered in the mockup; the user didn't switch).
- "Plan a banquet" (the mockup's label) goes to `/banquet` (the halls page), not straight to the request form.
- The welcome and the panel share the container's left edge at every width.
- The photo lies under the navbar on phones too, so the overlay applies at every width.
- Its own pull request, stacked on the navbar's.
- The check-in/out/restaurant row, the room list with its "from" price, and the tagline line leave the hero.
- One new display size above the type scale, for this heading only.
- The panel follows the page's theme; only the photo and the welcome are night.
- The entrance is compressed (heading at 100ms rather than the brief's ~650ms) and the photo brightens instead of
  fading in from nothing, to keep the first paint fast.
- The scroll cue draws once (no loop) and only shows from 901px.

## Left to the builder

- Exact gradient stops and the champagne shade, within the contrast rule.
- The photo's focus point on phones and wide screens.
- The new display size's exact clamp, the spacing values, the scroll cue's exact position.
- Icon drawings, in the style of `icon.tsx`.
- Whether `StayBar` gets a prop for its hero look or the classes live in it outright (it has one use).
