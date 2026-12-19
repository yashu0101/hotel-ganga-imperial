# Rooms pages: editorial redesign (direction A)

Date: 19 December 2026. Branch `feat/rooms-editorial`, worktree `.claude/worktrees/rooms-editorial`.
Mockup: `.superpowers/brainstorm/1159-1797672746/content/rooms-mockups.html` (direction A, "Ivory editorial").

## Intent

The user pasted a generic "AURELLE" luxury brief for the rooms pages (AURELLE means this hotel, as with the hero and
typography briefs). The aim is for `/rooms` and each `/rooms/[slug]` to feel like a five-star boutique hotel:
large photos, editorial type and space, a request panel beside the room, and subtle motion. Built from the
hotel's real content only.

## Decided

- **Request panel, not booking** (user, 19 Dec). The panel collects dates, guests and rooms. It shows the room
  charge "+ GST" and hands the request to `/book`. No availability, no tax amount, no total with GST, no payment.
  The brief's live availability and overlap prevention belong to the Razorpay instant-booking branch.
- **Direction A for both pages, Deluxe Room photo in the `/rooms` opening** (user, 19 Dec, from the mockup).
- **Nothing unconfirmed is shown** (user's 17 Dec rule). Sections without real content are left out:
  - Collections (Signature, Premium, Exclusive): none exist.
  - Guests filter and the guests, bed, size and view facts: blank for all four rooms until approved. The facts row
    and the existing comparison table appear by themselves once staff fill them in.
  - Reviews: none stored, and sample reviews are never shown as real.
  - Floor plans: none.
  - A long "room experience" text: none written yet.
  - A separate highlights list: it would repeat "In the room".

## Approaches considered

1. **Request panel on the room page, handing off to `/book` (picked).** It reuses `/book`'s form, checks and
   notifications, and fits the request model.
2. **Live booking with availability.** Needs room counts, GST rates and refund rules from the hotel. It is the
   Razorpay branch's work, blocked on those inputs.
3. **The panel sends the request itself** (name and phone in the panel). It duplicates `/book`'s form and checks
   for little gain. Rejected.

Visual directions shown: A "Ivory editorial" (alternating photo and text rows; photo grid under the breadcrumb)
and B "Night gallery" (offset grid on night blue; full-screen photos with the title on them). A was picked.

## What gets built

### `/rooms`
- **Opening**: the Deluxe Room photo full width, under the navbar's overlay mode (as on the home page). A dark
  gradient from the left, and these words:
  - eyebrow "The art of staying";
  - heading "Spaces to unwind." with an italic brass second line "Moments to remember.";
  - lede "Four room types in Sarnath, from the Deluxe Room to the Suite. Tell us your dates and we'll suggest
    the one that suits your stay." (the mockup's "a quiet … with its own living room" can't come from the data);
  - a "See the rooms" link down to the list.

  The lede's room names and count must come from the data (number of visible rooms, cheapest and most expensive by
  rate), not be hard-coded. The photo slowly zooms out as the page opens (`.m-enter*` / `.m-dusk` style, CSS).
- **Filter bar**, sticky under the navbar. It shows the count ("4 room types", or "2 of 4 room types"), then:
  - Sort: our order, or price low to high or high to low (by `nightlyRate(rate)`);
  - Price: a slider from the lowest to the highest rate, in ₹500 steps;
  - Includes: checkboxes built from every visible room's `inRoom` and `services`;
  - Clear.

  Client-side, and keyboard-operable. Without JavaScript every room shows. A filter with nothing to choose
  between is left out. "No room matches" offers Clear.
- **Room rows**: photo (7/12) and text (5/12), swapping sides on each row; one column on phones, with the photo
  full bleed. The text has:
  - number ("01 / 04");
  - name (link);
  - tagline (italic, when set);
  - description;
  - up to six inclusions with icons, then "+N more" (as the cards did; the mockup showed four);
  - rate ("₹4,000 / per night + GST"; both rates when a double rate is set; "Example rate" badge kept);
  - "Explore the room →" and a quiet "or request it now" (`/book?room=`).

  A room with a second photo crossfades to it on hover. Hover and focus: photo zoom (1 → 1.04, `.m-zoom`), name
  turns to the CTA colour, arrow nudges. The photo unveils and the text rises on scroll (`data-reveal`).
- The **comparison table** stays as it is: shown only once sizes, beds or guest numbers are approved.

### `/rooms/[slug]`
- **Breadcrumb**: Home / Rooms / name (existing `PageCrumbs` and `BreadcrumbJsonLd`).
- **Gallery**: the room's photos (main photo first, then its extra photos).
  - Layout: 1 photo is one wide photo; 2 photos are large plus one beside it; 3 or more are large plus two
    stacked, with "View all N photos" when there is more than one.
  - Clicking any photo opens the **photo viewer**: the home Gallery's native `<dialog>` viewer, moved into a
    shared component. Arrow keys, Esc, swipe, thumbnails, focus returned on close, reduced motion respected.
  - On phones the grid becomes a swipeable strip with a "1 / N" counter.
  - The sample-photo disclosure stays.
- **Intro**: eyebrow "Stay with us", the name as h1, the tagline in italic (when set), the description.
- **Facts row** (guests, bed, size, view): only the approved ones; hidden while all are blank (as today).
- **In the room**: an icon grid of `inRoom` and `services` (lucide-react icons chosen by keyword, with a neutral
  fallback), then "We confirm exactly what's included for your dates when we send your quote."
- **Around the hotel**: the existing one-line list of the hotel's services, kept (my call: it is existing
  confirmed content).
- **Good to know**: the existing policies from the settings, with the link to all policies and FAQs.
- **Request panel** (client), sticky in the right column from 981px; on smaller screens it follows the intro.
  It is a GET form to `/book`, so it works before scripts load. Fields:
  - the rate block;
  - check-in and check-out (native date inputs, limits as in `StayBar`; check-out is suggested one night on);
  - guests (1–20) and rooms (1–10) steppers; guests are never fewer than rooms;
  - a hidden `room`.

  Below the fields:
  - the estimate: "8 Jan – 10 Jan · 2 nights" and "Room charge ₹8,000 + GST", from `stayRates()` × nights, with
    `REQUEST_COPY.estimateNote`. No estimate for a room without a rate.
  - date errors from `dateError()`, which disable the button;
  - "Request this room" (the filled button, `data-reserve-cta`) → `/book?room=…&checkin=…&checkout=…&guests=…&rooms=…`;
  - "We check availability for your dates and reply." plus `REQUEST_COPY.notHeld`, and the reply time when set;
  - Call and WhatsApp (`ContactActions`).
- **Other rooms**: up to three, as photo, name, rate and arrow, on the band colour.
- **Closing band** (night): "Your stay in Sarnath" / "Tell us your dates. We'll reply with your room and rate."
  It has Request this room, WhatsApp us, Call us and the not-held note. The page passes `footerInvite={false}`.
- **Phones**: the existing phone bar stays (Call, WhatsApp, Request this room). It keeps Call and WhatsApp in the
  same place on every page, and its request button already steps aside while the panel's is on screen. This is
  a change from the mockup, which showed the price there.

### Room data (new, optional, edited in Admin → Room Types)
- `tagline`: one italic line, up to 80 characters; hidden when empty. Built-in rooms get the four lines from the
  mockup ("Quiet comfort for work and rest", "Room to sit back and unwind", "A living room of your own", "Space for
  everyone together"). Production keeps what is stored, so staff type them in, or they arrive through the
  `STORED_ROOMS` content-update mechanism if the user wants that.
- `photos`: extra photos after the main one, picked from `ROOM_PHOTOS` in `config.ts` (the hotel's room photos);
  up to 8. The admin gets a multi-photo picker. The built-in Suite gets its sitting-area photo.
- Both are stored in Postgres (`tagline TEXT DEFAULT ''`, `photos TEXT DEFAULT '[]'`, added in `prepareRooms()`)
  and in the JSON store, are validated in `validation.ts`, and have admin strings in `i18n.ts` (en and hi).

## Constraints

- CLAUDE.md rules: request vocabulary and the "we" voice; prices "+ GST" only, with no rate and no amount; one
  filled button per view; sentence case; every page has a `description`; sample photos keep their disclosure.
- Motion: the site's CSS vocabulary (`motion.css`, `MotionEffects`), not Framer Motion (my call). One motion
  system keeps reduced motion, no-JS visibility and print working, and keeps client JS off server pages. Only
  transform, opacity, clip-path and colour animate, and nothing loops. Page transitions between `/rooms` and a
  room page use React's `ViewTransition` only if Next 16.4 supports it without an experimental flag; otherwise
  they are left out.
- Pages stay server components with `revalidate = 300`; only the filter list, the gallery viewer and the request
  panel are client components.
- Fonts and colours as live: Playfair Display, DM Sans, Manrope; brass for the brief's champagne, night for its
  forest green.
- No horizontal overflow from 320px up; the brief's breakpoints map to the site's (`sm` 601, `md` 901, `lg` 1101).

## Anti-goals

Showing anything as available or confirmed; any GST figure; invented amenities, collections, reviews or room facts;
a second motion system.

## Left to the builder

Exact component split and names, icon keyword table, test hooks, how the panel's estimate is laid out at 320px.

## Checks

Lint, `tsc --noEmit`, `format:check`, unit tests, build, and `test:e2e` (the `/rooms`, room page and `/book` specs).
Add unit tests for the filter and sort helper, the estimate, the icon mapping and the two new fields in both stores,
and e2e tests for the filters, the panel's `/book` link and the viewer's keyboard use.
