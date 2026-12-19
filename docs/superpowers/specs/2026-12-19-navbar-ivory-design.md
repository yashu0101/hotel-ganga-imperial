# Navbar redesign: "ivory, as in the brief"

Date: 19 December 2026. Status: design, awaiting approval.

## Intent

The user wants the guest site's navbar to look like a five-star boutique hotel's: minimal, editorial, quiet. They
pasted a generic brief (brand "AURELLE": a bar that is clear over the page and turns ivory with a blur on scroll, a
serif wordmark with a small tagline, spaced links, one outlined button with an arrow, a full-screen phone menu with
entrance and exit animations, keyboard access). They asked to apply that look to Hotel Ganga Imperial's own navbar,
keeping the hotel's name, links and request wording.

Three directions were mocked up (clear at the top in all three; A turns ivory on scroll with nothing but name, links
and button; B adds a reservations line above; C turns night blue). **The user picked A.** The mockup is in the
brainstorm session (scratchpad, `navbar-directions.html`) and is the visual reference for this document.

## Goals

- The navbar reads as a premium hotel's: the hotel's name as a spaced serif wordmark with its tagline, five links in
  small spaced capitals, one outlined request button with an arrow, and nothing else on a wide screen.
- Clear (no background) at the top of every page; ivory with a soft blur and a faint shadow once the page scrolls.
- A full-screen phone menu that opens and closes with an animation.
- Hover and keyboard focus share one refined response: the colour shifts, the link lifts 1px, and an underline
  draws out from its centre.
- Nothing works worse than today: dropdowns, keyboard use, focus handling, the phone bar, the home page's scroll walk.

## Non-goals

- The brief's own brand, links (Home, Stay, Experiences, About), palette and fonts. The hotel's name, link order
  (Rooms, Services, Dining, Banquet, Contact: the hotel's order of 14 December 2026), the site's colours and its fonts
  (Fraunces, Mulish) stay.
- A logo. The "GI" monogram (`BrandMark`) leaves the navbar; the hotel's real logo can come in when it sends one.
- Framer Motion or any new dependency (see Approaches).
- Changes to the phone bar (`MobileBar`), the hero, or the dropdowns' contents.

## Anti-goals (a failure even if it works)

- "Book your stay" or any wording that promises a booking: the button keeps the page's request label
  ("Request a stay", "Plan your banquet", …).
- Brass as text on a light surface (it fails contrast; the design system forbids it).
- Animating layout (height, padding, position): the site's motion rules allow only transform, opacity, clip-path,
  filter, colour, shadow and background-size.
- Links folding behind the menu button on a common laptop (1280px wide and up).
- Losing keyboard access, focus return, or the page lock the current menu has.

## Approaches

1. **Restyle the current `HeaderBar` in place, animated with CSS (picked).** Keeps the shadcn Navigation Menu's
   keyboard handling for the dropdowns, Radix Dialog's focus trap and Esc for the phone menu, and the e2e suite's
   footing. Motion goes into `motion.css` like everything else on the guest site, so reduced motion keeps working.
2. **The same with Framer Motion, as the brief names.** Rejected: about 35–40 KB more JavaScript on every page and a
   second animation system next to `motion.css`, to animate one menu that CSS keyframes already animate (Radix keeps a
   closing panel mounted until its CSS animation ends, so exit animations work without a library).
3. **A new standalone navbar component from scratch.** Rejected: throws away the tested dropdown keyboard handling and
   most of `e2e/navbar.spec.ts` for no visible gain.

The user chose 1 ("go with CSS").

## The design

### Wide screens (the links showing)

One row, edge to edge, three parts: wordmark at the far left, links centred, button at the far right (the current
equal-share layout, which keeps the links midway).

- **Height:** 88px at the top of a page, 72px once it has scrolled, as in the mockup (the user chose the shrink on
  19 December 2026). Only the look shrinks; the page never moves. See "The shrink" below. At ≤900px the bar stays
  64px and does not shrink.
- **Wordmark** (the home link): "Ganga Imperial" in Fraunces, upper case through CSS, letter-spaced about 0.16em, at
  a size from the site's scale (about 21–23px). Under it the hotel's tagline (`HOTEL_TAGLINE`, "Grandeur by the
  Ganges") in Mulish bold capitals at 10px, letter-spaced about 0.34em, in a dark bronze that passes AA on sandstone
  (the mockup used `#7a5c2c`, 5.4:1), led by a short brass hairline. The tagline is the one size below the type
  scale. The link's accessible name contains the words it shows, in order (the e2e test checks this), and still
  says it is the hotel and leads home.
- **Links:** Mulish bold, upper case through CSS, 13px (the scale's smallest), letter-spaced about 0.2em, about 44px
  apart on a wide bar. Rooms and Banquet keep their click-to-open dropdowns (when the menu data lists something)
  with a small chevron; the others are plain links.
- **Hover and keyboard focus:** colour moves to the brand indigo (in the dark theme, to marigold, like today's night
  bar), the link rises 1px, and a 1px underline in the link's colour draws out from the centre (about 400ms, the
  site's `--m-ease`). The current section (`aria-current="page"`, also on a dropdown trigger) keeps its underline
  drawn. Keyboard focus also shows the site's focus ring.
- **Request button:** outlined, 1px border in the text colour, no fill, square corners, 13px bold capitals
  letter-spaced about 0.2em, about 46px tall, followed by the `arrow-right` icon. Hover and focus fill it with the
  text colour (sandstone text) and nudge the arrow 4px right. It is no longer the filled `cta` button. It keeps
  `reserve`'s href and label (`null` on `/book` leaves it out, as now).
- **Removed from the bar:** the GI monogram, the reservations number, the WhatsApp button, the theme switch, and the
  divider before the button. See "Where the removed things go".

### The clear-to-ivory change

- The header stays `sticky` at the top and in the page's flow (no overlap, no negative margins). Every page already
  starts on the page colour (the hero is `bg-background`; `PageIntro` has no background), so a clear bar at the top
  looks like part of the page.
- At the top: no background, no shadow, no bottom line.
- Once the page has scrolled more than 8px (today's threshold): the page colour at about 84% opacity with a 14px
  backdrop blur (slight saturation lift), a hairline shadow (`0 1px 0` of the ink at about 6%) and a soft drop shadow.
  Browsers without `backdrop-filter` get the page colour at about 96% instead.
- The change animates background colour, shadow and backdrop filter over about 450ms with `--m-ease`; with reduced
  motion it is instant.
- Because the colours are the theme's tokens (`bg-background`, `text-foreground`), the dark theme works on its own:
  clear over the dark page at the top, the night page colour with the blur once scrolled.
- The header is no longer a `.night` panel; it follows the page's theme. Its print rule (hidden in print) stays.

### The shrink (above 900px)

The bar looks 88px tall at the top and 72px once scrolled, without animating layout (the site's motion rules) and
without moving the page or the home page's pinned photos:

- The header's box is always 88px in the page's flow, so nothing below it ever moves.
- The ivory background (with its blur and shadows) is its own layer, 88px tall. Scrolled, it moves up 16px
  (`transform`), so 72px of it shows and its shadow sits under the visible edge. At the top it is clear anyway.
- The row's contents (wordmark, links, button) move up 8px with it (`transform`), so they stay centred in the
  visible 72px.
- Scrolled, the 16px strip under the visible bar is empty and lets clicks and hovers through to the page (no
  pointer events on the header's box; the controls and the dropdown panels keep theirs).
- Both moves use the same 450ms `--m-ease` as the colour change; with reduced motion the bar snaps between states.
- The dropdown panels open from the visible bar's bottom edge in both states.
- Two height tokens above 900px: `--header-h` is the scrolled height (72px), which the scroll padding, the hero
  walk's pin (`walk:top-(--header-h)`, `--hero-stage`), the `/book` summary's sticky offset and `MobileBar`'s
  observer read, since all of them matter once the page has scrolled. A new top-of-page token (88px) sizes the
  header's box and anything measured at the very top (the hero's still opening,
  `md:landscape:[--hero-stage:clamp(560px,calc(100svh-…),900px)]`). The builder checks each `--header-h` use and
  picks the right one. At the very top the walk's photo area may run up to 16px past the bottom of the window until
  the first scroll; that is acceptable.
- At ≤900px both tokens are 64px.

### The dropdown panels

Same contents and behaviour as today (Rooms: the facade photo card leading to `/rooms`, then each room with its
"from" rate and the rates note; Banquet: the overview card, each hall with its capacity, the packages). They take
the page's colours instead of the night bar's: the card surface, ink text, the site's line colour, a soft shadow.
The two lead cards stay dark (the Rooms photo card with its night gradient and light text, the Banquet overview card
in night with its brass top edge); give each the `night` class so their text keeps its contrast. The rows' brass bar
and 4px nudge on hover stay.

### Narrower bars (the links folded)

- The links fold into the menu when the bar is too narrow for the wordmark, the five links and the button. As today,
  the fold is a container query in rem on the bar, so a larger browser font folds it sooner. Before folding, the
  gaps between links tighten (44px down to about 28px). The links must still show at 1280px with the default font;
  the builder measures the real bar and sets the fold point (expected near today's 76rem).
- Folded, the bar shows the wordmark, then on the right the request button (above 900px, as now) and the menu
  button.
- **Menu button:** a bare three-line icon (1px lines, about 22px wide) in a 44px target, named "Menu" for assistive
  technology, no border. It replaces today's outlined "Menu" button.
- **At ≤900px:** the bar is 64px, the wordmark smaller (about 16px) and the tagline hidden (at that size it would be
  unreadable); the request button leaves the bar as now, because the phone bar carries Call, WhatsApp and the
  request.

### The full-screen menu

Opened by the menu button wherever it shows (phones and folded wider bars).

- **Surface:** the whole screen, in the night palette (`night` class, the same in both themes), above the phone bar.
- **Top row:** the wordmark (tagline in brass, allowed on night) at the left and a close button (an ✕ of two 1px
  lines, 44px target, named "Close menu") where the menu button was.
- **Links:** the five links, then "Policies and FAQs", in Fraunces light at about 27px, each in a 56px+ row with a
  night-line rule beneath. The current section is marked (`aria-current`, in marigold as today). Rooms and Banquet
  are plain links to `/rooms` and `/banquet`; the room names are no longer listed under Rooms (those pages list them).
  Rooms and Banquet may carry a small capitals count from the menu data ("4 room types", "2 halls") when there is
  one; nothing when there isn't.
- **Foot:** the request button (the same outlined style, brass border, full width) when `reserve` is set, the
  reservations number as a call link, WhatsApp (opens in a new tab, as now), and the theme switch with its label.
  Only configured contact details show, as everywhere.
- **Opening:** the panel wipes down from the top (a clip-path from fully clipped at the bottom to open, about 600ms,
  `--m-ease`); the rows rise into place one after another (the existing `m-menu-item` stagger in `motion.css`
  block 9); the foot fades in last.
- **Closing:** the panel wipes back up, faster (about 350ms). Use CSS keyframes on `data-state` so Radix keeps the
  panel mounted until the closing animation ends.
- **Wide screens (above 900px, links folded):** the same content in two columns, so it doesn't read as a stretched
  phone menu: the links on the left (aligned with the wordmark, at most about 560px wide), and on the right,
  bottom-aligned, the request button, the number, WhatsApp and the theme switch, at most about 360px wide.
- **Reduced motion:** it appears and disappears at once.
- **Behaviour kept from today:** focus moves to the first link on opening, stays inside the menu, Esc and the close
  button close it, focus returns to the menu button, the page behind stops scrolling, a link closes the menu, and the
  menu closes itself when the window grows past the fold.

### Where the removed things go

- **Reservations number and WhatsApp:** at ≤900px the phone bar has both (unchanged); on every width the full-screen
  menu has both; the footer's "Reach us" column already lists the numbers; `/contact` has everything. Above 900px
  with the links showing, the bar no longer shows the number. (The user saw this in the mockup's notes and picked A.)
- **Theme switch:** the full-screen menu (with its label) and the footer's bottom line, on every page with a footer.
  `/book` has no footer, so a wide-screen guest there has no switch; the saved choice from other pages still applies.

### Over a photo: the `overlay` mode (home page)

Added on 19 December 2026 at the user's request, for the full-photo home hero built in a separate session
(`docs/superpowers/specs/2026-12-19-hero-full-photo-design.md`, which owns `Hero.tsx` and the home `page.tsx`).

- `<Header overlay />` passes `overlay` to `HeaderBar`. Only the home page passes it (the hero session's edit).
- At the top of the page, at every width (the wide bar, the folded bar and the 64px phone header), the row is a
  `night` panel with a transparent background. The site's tokens flip there: night-ink text, the tagline in brass,
  the request button and the menu button outlined in night ink. The photo shows through the whole 88px (64px) box.
- Once scrolled past 8px, it is exactly the normal ivory state.
- A dropdown opened at the very top of the home page inherits the night panel. That is accepted.
- This branch adds the prop but no page uses it yet. The hero branch, stacked on this one, passes it and tests it.

### Pages that render the bar themselves

`/book` (`reserve={null}`, its own menu data) and the error page (no menu) render `HeaderBar` directly; they get the
same bar. `/book`'s sticky summary uses `--header-h`, so it follows the new height.

## Constraints

- Next.js 16.4, React 19.3, Tailwind v4 with the site's tokens and scales (`app.css`), shadcn components in
  `src/components/ui` (`navigation-menu`, `sheet`, `button`). The guest site's motion lives in `motion.css` (block 9
  is the chrome's); follow its rules (no layout animation, gated on `prefers-reduced-motion: no-preference`, hover
  effects on `(hover: hover)`).
- WCAG AA: text contrast, a visible focus state on every control, 44px targets, the wordmark's accessible name
  containing its visible words (2.5.3).
- `e2e/navbar.spec.ts` covers the navbar. Tests whose behaviour changes on purpose are updated, not deleted: the
  number in the bar ("the number is one tap away" moves to the menu), the fold widths ("between 901 and 1215px"),
  the menu's name and look ("the menu slides in…"), and anything relying on the `.night` header or the `cta` button
  in the bar. Add tests that the bar has no background at the top and gains it after scrolling, that above 900px
  its visible height goes from 88px to 72px while the content below it does not move, that a click in the strip
  under the scrolled bar reaches the page, and that the current section's underline shows.
- `CLAUDE.md`'s navbar description (the "It is a full-width sticky night bar…" passage and the link/fold widths)
  is updated to describe the new bar.
- Before calling it done: lint, `tsc --noEmit`, `format:check`, unit tests, build, and `test:e2e` (the navbar and the
  public pages change).

## Where it is built

- On a new branch off `refactor/folder-structure`: the paths above (`src/components/layout/…`, `home/Hero.tsx`) exist
  only there; on `main` the components are still flat in `src/components`. That branch is pushed but has no PR yet.
- Open PR #21 (`fix/footer-phone-labels`) edits `Footer.tsx` at its old path. This design touches the footer only to
  add the theme switch to its bottom line, so the overlap is one small, mechanical merge.
- `chore/add-ui-libraries` (not merged) adds animation libraries. This design does not use them (see Approaches).
- The mockup lives only in the brainstorm scratchpad and may be cleared; this document is the reference.

## Calls made for the user (open to correction)

- The site's colours and fonts instead of the brief's (sandstone ≈ ivory, brass ≈ champagne, ink ≈ charcoal).
- The hotel's tagline instead of "Luxury Retreats"; the tagline hidden on phones.
- 88px shrinking to 72px (the mockup's 92 to 74, rounded to the site's 8px steps); phones stay 64px, no shrink.
- The GI monogram leaves the bar.
- The theme switch moves to the menu and the footer; no switch on `/book` on wide screens.
- Room names no longer listed in the phone menu.
- On wide screens with the links folded, the full-screen menu is two columns (links left, contacts right).
- Built on a branch off `refactor/folder-structure`.
- The request button is outlined, not the filled saffron button.

## Left to the builder

- Exact sizes from the type scale, the fold point, the gap steps, the blur and shadow values within the ranges
  above, and the accessible name's exact wording within its rule.
- How the full-screen panel is built on the shadcn `Sheet` (a `top` side made full-screen) or Radix Dialog directly,
  as long as the behaviour above holds.
- Whether the request button becomes a new `Button` variant or classes in `HeaderBar`.
