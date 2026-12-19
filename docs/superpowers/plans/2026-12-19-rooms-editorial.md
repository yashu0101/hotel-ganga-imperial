# Rooms pages: editorial redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/rooms` and `/rooms/[slug]` in the approved "Ivory editorial" direction (A), with filters, a photo
gallery and viewer, an amenity icon grid and a request panel that hands off to `/book`.

**Architecture:** The pages stay server components (`revalidate = 300`). Three client pieces carry the
interactivity: the filtered room list, the room gallery with its viewer, and the request panel, which is a GET form
to `/book`. Pure helpers live in `src/lib/rooms.ts` and are unit-tested. Two optional room fields are added in
both stores and the admin: `tagline` and `photos`.

**Tech Stack:** Next.js 16.4 App Router, React 19.3 (`ViewTransition`), Tailwind v4 + shadcn/ui, `radix-ui` Popover,
lucide-react icons, the site's CSS motion vocabulary (`motion.css`, `MotionEffects`), `node --test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-19-rooms-editorial-design.md` (read it first). Mockup:
`D:\Clinet_Projects\hotel-ganga-imperial\.superpowers\brainstorm\1159-1797672746\content\rooms-mockups.html`, direction A.

## Global Constraints

- Guest copy: the "we" voice, sentence case, request vocabulary (request, enquire; never book, booking, reserve or
  submit); never promise availability or confirmation.
- Prices only say "+ GST" (`REQUEST_COPY.perNight`, `REQUEST_COPY.plusGst`): no GST rate and no GST amount. The
  test "prices only say '+ GST'" must keep passing.
- Nothing unconfirmed: no collections, reviews, floor plans, guests filter or invented amenities. Empty facts and
  lists are never shown.
- One filled button per view: the `cta` variant with `data-reserve-cta`. Card actions use `outline` or `link`.
- Colours come from tokens only (`bg-background`, `bg-card`, `bg-band`, `text-muted-foreground`, `border-border`,
  `text-brass`, `.night`), so the dark theme works. No literal hex in components.
- Type roles: `font-heading` (Playfair Display), the default `font-sans` (DM Sans), `font-label` (Manrope) and
  `eyebrow`; nothing heavier than 600. Italic only for the taglines and the hero's second line.
- Motion: the `motion.css` vocabulary only (`data-reveal*`, `.m-enter*`, `.m-dusk`, `.m-zoom`, `.m-nudge`,
  `.m-parallax`). Rooms-specific rules go in a new numbered block of `motion.css`, listed in its index comment.
  Only transform, opacity, clip-path, filter and colour animate; nothing loops; reduced motion and no-JS
  visibility hold. Never nest a revealed element in another. No Framer Motion.
- Sample photos keep their disclosure (`roomImageLabel()`); sample rates keep "Example rate".
- Every page keeps a `description`; titles stay as today.
- No horizontal overflow from 320px. Breakpoints: `sm` 601, `md` 901, `lg` 1101; the request panel goes sticky in
  the right column from `lg`.
- Tests: `tests/reservation.test.mjs` loads modules with `load(file, mocks)`, and every import must be in `mocks`.
  Before calling a task done, run lint, `npx tsc --noEmit`, `npm run format:check` and `npm test`. The last task
  also runs `npm run build` and `npm run test:e2e`.

## Review Focus

1. **A room with no readable rate ("Rate on request")** must stay in the list whatever the price filter, sort last
   by price, and get no estimate in the panel while still linking to `/book?room=`. Tests in Tasks 3 and 6.
2. **Fewer than two distinct rates, or one room**, must not show a price slider that does nothing (`rateBounds`
   returns null). The same goes for an "Includes" list with fewer than two choices. Tests in Tasks 3 and 5.
3. **Extra photos that repeat the main photo or each other** must show once; at most 9 photos. Test in Task 3.
4. **Dates across a month end or DST-free UTC math**: 2027-03-30 → 2027-04-02 is 3 nights; check-out before
   check-in shows `dateError()`'s message and disables the button. Tests in Tasks 3 and 6.
5. **Guests below rooms**: raising rooms to 3 with 2 guests makes guests 3; rooms stay 1–10 and guests 1–20.
   e2e test in Task 6.

---

### Task 1: Room data: `tagline` and `photos`

**Files:**
- Modify: `src/lib/types.ts` (Room), `src/lib/validation.ts` (rule type + `ROOM_SCHEMA`), `src/lib/db.ts`
  (`ROOM_FIELDS`, `ROOM_LISTS`, `prepareRooms`, `roomRow`, `normalizeRooms`, `addRoom` defaults), `src/lib/config.ts`
  (`ROOM_PHOTOS`, built-in rooms), `data/db.json` (rooms)
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- Produces: `Room.tagline?: string` (≤ 80 chars, "" = none); `Room.photos?: string[]` (extra photos after `image`,
  `/images/…` paths, ≤ 8); `ROOM_PHOTOS: readonly Photo[]` in `config.ts` = `[PHOTOS.roomDeluxe, PHOTOS.roomPremium,
  PHOTOS.roomSuite, PHOTOS.roomSuiteLounge, PHOTOS.roomFamily, PHOTOS.roomTwin]`; validation rule
  `{ type: "imagePaths"; maxItems: number }`.

- [ ] **Step 1: Write the failing tests**

```js
test("rooms keep an optional tagline and extra photos in the JSON store", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [{ name: "Suite", text: "", image: "", rate: "", sample: false }] } });
  const [suite] = await store.db.getRooms();
  assert.deepEqual([suite.tagline, suite.photos], ["", []], "older rooms read back with empty defaults");
  const saved = await store.db.updateRoom(suite.id, { tagline: "A living room of your own", photos: ["/images/room-suite-lounge.jpeg"] });
  assert.deepEqual([saved.tagline, saved.photos], ["A living room of your own", ["/images/room-suite-lounge.jpeg"]]);
  assert.deepEqual(store.saved().config.rooms[0].photos, ["/images/room-suite-lounge.jpeg"]);
});

test("Postgres adds the tagline and photos columns and stores photos as JSON", async () => {
  // Same fake-sql pattern as the other Postgres tests: record statements, return rows.
  // Assert: an "ADD COLUMN IF NOT EXISTS tagline TEXT DEFAULT ''" and an "ADD COLUMN IF NOT EXISTS photos TEXT DEFAULT '[]'"
  // statement ran; updateRoom(id, { photos: ["/images/a.jpeg"] }) sent '["/images/a.jpeg"]'; a row with
  // photos '["/images/a.jpeg"]' and tagline 'x' reads back as photos ["/images/a.jpeg"], tagline "x".
});

test("room photos must be site photos, at most eight", () => {
  const check = v => validation.validate(validation.ROOM_SCHEMA, { name: "Suite", ...v }, true);
  assert.equal(check({ photos: ["/images/room-suite-lounge.jpeg"] }).ok, true);
  assert.equal(check({ photos: ["https://example.com/x.jpg"] }).ok, false);
  assert.equal(check({ photos: Array(9).fill("/images/a.jpeg") }).ok, false);
  assert.equal(check({ tagline: "x".repeat(81) }).ok, false);
});
```

Use the exported validator's real name and signature from `validation.ts` (the one `admin-route.ts` calls). Extend
"built-in rooms have their own address, real images…" so every `photos` path in `config.ts` and `data/db.json`
exists under `public/`, and so the Suite's `photos` is `["/images/room-suite-lounge.jpeg"]`.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `node --test --test-name-pattern="tagline|room photos|built-in rooms" tests/reservation.test.mjs`
Expected: FAIL (fields missing, unknown field rejected).

- [ ] **Step 3: Implement**

- `validation.ts`: add the `imagePaths` rule type. The value must be an array of ≤ `maxItems` strings, each
  matching the `imagePath` regex; trim and drop duplicates. Its fallback is `[]`. Add to `ROOM_SCHEMA`:
  `tagline: { type: "string", max: 80 }`, `photos: { type: "imagePaths", maxItems: 8 }`.
- `db.ts`:
  - Add `"tagline"` and `"photos"` to `ROOM_FIELDS`, and `"photos"` to `ROOM_LISTS`.
  - In `prepareRooms()`, add `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS tagline TEXT DEFAULT ''` and
    `… photos TEXT DEFAULT '[]'` beside `double_rate`.
  - `roomRow`: `tagline: r.tagline ?? ""`, `photos: parseList(r.photos)`.
  - `normalizeRooms`: `room.tagline ??= ""; room.photos ??= [];`.
  - `addRoom` defaults: `tagline: "", photos: []`.
- `config.ts`: `ROOM_PHOTOS`. Give the built-in rooms these taglines, in this order: "Quiet comfort for work and
  rest", "Room to sit back and unwind", "A living room of your own", "Space for everyone together". Give the Suite
  `photos: ["/images/room-suite-lounge.jpeg"]` and the others `photos: []`. Mirror both in `data/db.json`'s four
  rooms.
- Do not add these fields to `STORED_ROOMS`. Production keeps what is stored (spec), and staff fill the fields in.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test`. Expected: all pass, including the 18 December production-content tests. They compare named
fields only.

- [ ] **Step 5: Commit**: `git commit -m "Rooms: an optional tagline and extra photos per room, in both stores"`

---

### Task 2: Admin: edit the tagline and pick extra photos

**Files:**
- Modify: `src/components/admin/CollectionEditor.tsx` (new field kind), `src/components/admin/collections.tsx`
  (rooms fields), `src/lib/i18n.ts` (en + hi), `src/app/admin/admin.css` (picker grid)
- Test: `e2e/admin.spec.ts`

**Interfaces:**
- Consumes: `ROOM_PHOTOS` (Task 1).
- Produces: `FieldSpec.kind` gains `"images"`: checkboxes over `options` (each with a thumbnail and its caption).
  The value is a `string[]` in the order ticked. A saved path that is not in `options` still shows, ticked.

- [ ] **Step 1: Write the failing e2e test** in `e2e/admin.spec.ts`: "staff give a room a tagline and extra photos".
  Sign in, open Room Types, then Suite. Fill "Tagline" with "A living room of your own", tick "Suite sitting area"
  under "More photos" and save. Then `GET /api/rooms`: the Suite has that `tagline` and its `photos` contain
  `/images/room-suite-lounge.jpeg`. Afterwards restore the original values through the API.
- [ ] **Step 2: Run it and confirm it fails**:
  `npx playwright test e2e/admin.spec.ts -g "tagline"` (through `npm run test:e2e -- …` if the runner needs it).
  Expected: FAIL, no "Tagline" field.
- [ ] **Step 3: Implement**
  - In `CollectionEditor`, convert `"images"` like `"list"` but keep it as an array.
  - Render a `fieldset` (legend = label) of `label > input[type=checkbox] + img + caption` tiles, in an
    `.adm-photo-pick` grid.
  - Rooms fields:
    - `tagline`: text, group basics, after `name`, placeholder "A living room of your own", hint
      `admin.h.tagline` ("One short line in italics under the room's name. Leave empty for none.").
    - `photos`: kind `images`, group photo, after `image`, options from `ROOM_PHOTOS`, hint `admin.h.photos`
      ("Shown after the main photo on the room's page, in this order.").
  - Add the en and hi strings `admin.f.tagline` ("Tagline"), `admin.f.photos` ("More photos") and the two hints.
- [ ] **Step 4: Run the test again**. Expected: PASS. Then run `npm run lint` and `npx tsc --noEmit`.
- [ ] **Step 5: Commit**: `git commit -m "Admin: a room's tagline and a picker for its extra photos"`

---

### Task 3: Room helpers (`src/lib/rooms.ts`)

**Files:**
- Create: `src/lib/rooms.ts`
- Test: `tests/reservation.test.mjs` (load with `{ "@/lib/reservation": dates, "@/lib/config": builtInContent() }`)

**Interfaces:**
- Consumes: `nightlyRate`, `stayRates`, `dateError`, `addDaysISO` (reservation.ts); `PHOTOS`, `Photo` (config.ts).
- Produces:
  - `roomPhotos(room: Pick<Room, "name" | "image" | "sample" | "photos">): Photo[]`. The main photo comes first,
    then the extra photos, with no repeats and at most 9. Each photo's caption and `sample` come from the matching
    `PHOTOS` entry; otherwise the caption is the room name and `sample` is the room's `sample` for the main photo
    and `false` for the extras.
  - `type RoomSort = "ours" | "price-asc" | "price-desc"`; `type RoomFilter = { sort: RoomSort; maxRate: number | null; includes: string[] }`.
  - `filterRooms(rooms: Room[], f: RoomFilter): Room[]`. Rules:
    - A room with no readable rate always passes the price filter and sorts last.
    - `includes` must all be in `inRoom` or `services`.
    - "ours" keeps the input order; ties keep the input order.
  - `roomInclusions(rooms: Room[]): string[]`: the union, in first-seen order.
  - `rateBounds(rooms: Room[]): { min: number; max: number } | null`: null when fewer than two distinct readable
    rates.
  - `roomsLede(rooms: Room[]): string`. Copy:
    - 2+ rooms: "Four room types in Sarnath, from the Deluxe Room to the Suite. Tell us your dates and we'll suggest
      the one that suits your stay." It uses the `COUNTS` words, ordered by rate (lowest to highest); if no rate
      can be read, it uses list order.
    - 1 room: "Our Deluxe Room in Sarnath. Tell us your dates and we'll reply with your room and rate."
    - 0 rooms: "Tell us your dates and we'll suggest the room that suits your stay."
  - `stayEstimate(room: Room, s: { checkin: string; checkout: string; rooms: number; guests: number }):
    { nights: number; total: number } | null`. It is null when the dates are missing, `dateError(…, true)` is
    non-empty, or the room has no rate. `total` = `stayRates(room, rooms, guests).perNight × nights`.
  - `type AmenityIcon = "wifi" | "air" | "tv" | "desk" | "breakfast" | "seating" | "living" | "bath" | "drink" | "checkout" | "bed" | "space" | "bedding" | "other"`;
    `amenityIcon(item: string): AmenityIcon`. Keywords, case-insensitive, first match wins: wi-fi|wifi → wifi;
    air con → air; televis|tv → tv; desk → desk; breakfast → breakfast; sitting|lounge|chair → seating;
    living → living; toiletr|bath → bath; drink → drink; check-out → checkout; bed (but not bedding) → bed;
    floor|space → space; bedding|linen → bedding; otherwise other.

- [ ] **Step 1: Write the failing tests** (one `test()` each):

```js
const rooms = load("src/lib/rooms.ts", { "@/lib/reservation": dates, "@/lib/config": builtInContent() });
const R = (name, rate, extra = {}) => ({ id: name, slug: name, name, text: "", image: "/images/" + name + ".jpeg", rate, sample: false, inRoom: [], services: [], ...extra });

test("room filters: price, inclusions and sort, keeping rooms without a rate", () => {
  const list = [R("a", "₹6,000/night", { inRoom: ["Wi-Fi"] }), R("b", "", { inRoom: ["Wi-Fi"] }), R("c", "₹4,000/night")];
  const names = f => rooms.filterRooms(list, { sort: "ours", maxRate: null, includes: [], ...f }).map(r => r.name);
  assert.deepEqual(names({}), ["a", "b", "c"]);
  assert.deepEqual(names({ maxRate: 5000 }), ["b", "c"]);
  assert.deepEqual(names({ includes: ["Wi-Fi"] }), ["a", "b"]);
  assert.deepEqual(names({ sort: "price-asc" }), ["c", "a", "b"]);
  assert.deepEqual(names({ sort: "price-desc" }), ["a", "c", "b"]);
});

test("rate bounds need two different rates", () => {
  assert.equal(rooms.rateBounds([R("a", "₹4,000/night"), R("b", "₹4,000/night"), R("c", "")]), null);
  assert.deepEqual(rooms.rateBounds([R("a", "₹4,000/night"), R("b", "₹7,500/night")]), { min: 4000, max: 7500 });
});

test("a room's photos: main first, extras after, no repeats, at most nine", () => {
  const p = rooms.roomPhotos({ name: "Suite", image: "/images/room-suite.jpeg", sample: false,
    photos: ["/images/room-suite-lounge.jpeg", "/images/room-suite.jpeg", "/images/room-suite-lounge.jpeg"] });
  assert.deepEqual(p.map(x => x.src), ["/images/room-suite.jpeg", "/images/room-suite-lounge.jpeg"]);
  assert.equal(p[1].caption, "Suite sitting area");
  assert.equal(rooms.roomPhotos({ name: "X", image: "/images/a.jpeg", sample: true, photos: Array.from({ length: 12 }, (_, i) => `/images/p${i}.jpeg`) }).length, 9);
});

test("the rooms lede names the count and the cheapest and dearest rooms", () => {
  const four = [R("Deluxe Room", "₹4,000/night"), R("Premium Room", "₹5,000/night"), R("Suite", "₹7,500/night"), R("Family Room", "₹6,000/night")];
  assert.equal(rooms.roomsLede(four), "Four room types in Sarnath, from the Deluxe Room to the Suite. Tell us your dates and we'll suggest the one that suits your stay.");
  assert.equal(rooms.roomsLede([four[0]]), "Our Deluxe Room in Sarnath. Tell us your dates and we'll reply with your room and rate.");
});

test("the stay estimate counts nights in UTC and needs valid dates and a rate", () => {
  const deluxe = R("Deluxe Room", "₹4,000/night");
  const at = (checkin, checkout, extra = {}) => rooms.stayEstimate(deluxe, { checkin, checkout, rooms: 1, guests: 2, ...extra });
  const start = inDays(40), end = dates.addDaysISO(start, 3);
  assert.deepEqual(at(start, end), { nights: 3, total: 12000 });
  assert.deepEqual(at(start, end, { rooms: 2, guests: 2 }), { nights: 3, total: 24000 });
  assert.equal(at(end, start), null);
  assert.equal(at("", ""), null);
  assert.equal(rooms.stayEstimate(R("x", ""), { checkin: start, checkout: end, rooms: 1, guests: 1 }), null);
});

test("each inclusion gets an icon from its wording", () => {
  const icon = rooms.amenityIcon;
  assert.deepEqual(
    ["Wi-Fi", "Air conditioning", "Television", "Work desk", "Complimentary breakfast", "Sitting area", "Separate living room", "Premium bath amenities", "Welcome drink", "Late check-out, subject to availability", "Double bed and single bed", "Extra floor space", "Extra bedding", "Something new"].map(icon),
    ["wifi", "air", "tv", "desk", "breakfast", "seating", "living", "bath", "drink", "checkout", "bed", "space", "bedding", "other"],
  );
});
```

- [ ] **Step 2: Run** `node --test --test-name-pattern="room filters|rate bounds|room's photos|rooms lede|stay estimate|inclusion gets" tests/reservation.test.mjs`.
  Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/lib/rooms.ts` with the signatures above. `COUNTS` moves here from `Hero.tsx` and
  `Rooms.tsx`, exported, and both import it.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit**: `git commit -m "Rooms: helpers for photos, filters, the lede, the estimate and amenity icons"`

---

### Task 4: A shared photo viewer

**Files:**
- Create: `src/components/ui/photo-viewer.tsx`
- Modify: `src/components/home/Gallery.tsx` (use it), `src/app/motion.css` (rename `.gallery-viewer` to `.photo-viewer` in block 8, rules unchanged)
- Test: `e2e/pages.spec.ts`

**Interfaces:**
- Produces: `export default function PhotoViewer(props: { photos: Photo[]; openAt: number | null; onClose: () => void; label: string })`.
  It is a client component. When `openAt` becomes a number it opens a modal `<dialog>` at that photo:
  - arrow keys move; Esc and a backdrop click close, with the existing fade;
  - a horizontal swipe of more than 40px moves;
  - with more than one photo there are previous and next buttons, and thumbnails (`aria-current` on the
    current one);
  - the caption line reads "<caption>. Photo n of N", with " (representative photo)" for samples;
  - on close, focus returns to the element that had it when the viewer opened.
- The markup, classes and behaviour come from Gallery's viewer as it is now; only the thumbnails and swipe are new.

- [ ] **Step 1: Write the failing e2e test**: "the home gallery's viewer moves with the keyboard and returns focus".
  Open the first gallery photo. ArrowRight shows "Photo 2 of 9". Esc closes. The first photo button is focused
  again. Clicking the second thumbnail shows "Photo 2 of 9".
- [ ] **Step 2: Run** `npm run test:e2e -- -g "home gallery's viewer"`. Expected: FAIL on the thumbnails.
- [ ] **Step 3: Implement** `PhotoViewer`, and replace Gallery's inline dialog with
  `<PhotoViewer photos={photos} openAt={current} onClose={() => setCurrent(null)} label="Hotel photo viewer" />`.
- [ ] **Step 4: Run the test and the other home e2e tests** (`-g "gallery"`). Expected: PASS.
- [ ] **Step 5: Commit**: `git commit -m "One photo viewer for the home gallery and room pages, with thumbnails and swipe"`

---

### Task 5: `/rooms`: opening, filter bar and editorial rows

**Files:**
- Create: `src/components/rooms/RoomsHero.tsx` (server), `src/components/rooms/RoomRow.tsx`,
  `src/components/rooms/RoomFilters.tsx` (client), `src/components/rooms/RoomCollection.tsx` (client),
  `src/components/ui/popover.tsx` (shadcn's popover written by hand over `radix-ui`'s `Popover`; site tokens; no
  `npx shadcn add`)
- Modify: `src/app/(website)/rooms/page.tsx`, `src/components/layout/InteriorShell.tsx` (an `overlay` prop passed
  to `Header`), `src/app/motion.css` (a new "Rooms" block), `src/app/app.css` (the view-transition morph rules)
- Test: `e2e/pages.spec.ts`, `e2e/navbar.spec.ts`, `e2e/staff-tools.spec.ts`

**Interfaces:**
- Consumes: `filterRooms`, `roomInclusions`, `rateBounds`, `roomsLede`, `roomPhotos`, `amenityIcon` (Task 3);
  `RoomRate`, `roomImageLabel` (`Rooms.tsx`).
- Produces:
  - `RoomRow({ room, index, total, eager })`: an `article` labelled by the room name.
  - `AmenityIconGlyph({ name, className })` (in `RoomRow.tsx`, exported): maps `AmenityIcon` to a lucide icon.
    The table is Wifi, AirVent, Tv, BriefcaseBusiness, Coffee, Armchair, Sofa, Bath, Wine, Clock, BedDouble,
    Maximize, Layers and Diamond. If one of those names is not in lucide-react 1.91, choose the closest existing
    icon and note it in the code.
  - The view-transition name `room-photo-<slug>`, used on the row photo and (Task 6) on the room page's main photo.

- [ ] **Step 1: Update and add the e2e tests**
  - `pages.spec.ts`:
    - The h1 for `/rooms` becomes "Spaces to unwind. Moments to remember." (with a space between the lines).
    - "room cards show each room's inclusions…" keeps its assertions. The rows list up to six inclusions with a
      "+N more" link beyond, as the cards did. Add: the Suite row has `.room-tagline` "A living room of your own".
  - New "rooms filters narrow and sort the list, and clear brings every room back":
    - Includes → "Separate living room" leaves one row, the Suite, and the count reads "1 of 4 room types".
    - Clear brings back 4 rows.
    - Sort → Price: high to low puts the Suite first.
    - Price: the slider at its lowest leaves only the Deluxe Room.
    - Pressing Escape closes an open panel.
  - New "the rooms page opens on the Deluxe Room photo under the clear navbar": the hero image `src` matches
    `room-deluxe`; at the top, `.site-header` has no visible surface (opacity 0) and the hero starts at y = 0.
  - `navbar.spec.ts`: tests that use `/rooms` as a plain interior page switch to `/guest-information`.
  - `staff-tools.spec.ts`: keeps "Representative photo" and "Example rate" on the added room's row.
- [ ] **Step 2: Run** `npm run test:e2e -- e2e/pages.spec.ts -g "rooms"`. Expected: the new and changed tests FAIL.
- [ ] **Step 3: Implement**
  - **`RoomsHero`**: the home hero's pattern (`-mt-header-top`, `pt-header-top`, a `.night` panel), the
    `PHOTOS.roomDeluxe` photo with `m-dusk`, and a left-to-right dark gradient.
    - eyebrow "The art of staying" (`text-brass`);
    - h1 with two masked lines (`.m-enter-line`): "Spaces to unwind." then
      `<em className="text-brass">Moments to remember.</em>`;
    - lede `roomsLede(rooms)`;
    - "See the rooms" link to `#rooms` with a down arrow;
    - height `min(88svh, 860px)`, at least 560px; on phones the photo fills the screen above the phone bar.
  - **`InteriorShell`**: an `overlay?: boolean` prop passed to `Header`. `/rooms` passes it.
  - **`RoomFilters`**:
    - a sticky bar under the navbar (`top: var(--header-h)`);
    - the count;
    - three Popover triggers (outline buttons):
      - Sort: radio inputs;
      - Price: a range input from `rateBounds.min` to `.max`, step 500, labelled "Highest nightly rate", showing
        "Up to ₹…";
      - Includes: checkboxes with `AmenityIconGlyph`;
    - Clear, shown only while something is set.

    A trigger shows its value ("Sort: high to low", "Price: up to ₹5,000", "Includes: 1"). Price is left out when
    `rateBounds` is null, and Includes when fewer than two inclusions exist.
  - **`RoomCollection`** holds the state, calls `filterRooms` and renders the rows, or an empty state: "No room
    matches these filters", the line "Try a higher price or fewer inclusions. Or tell us your dates and we'll
    suggest a room." and an outline "Clear filters" button. Its initial render shows every room, so the
    server-rendered HTML lists all of them.
  - **`RoomRow`**:
    - layout `md:grid-cols-[7fr_5fr]`, swapping sides on even rows (`md:[&:nth-child(even)>figure]:order-2`
      with columns `5fr 7fr`); one column below 901px with the photo full bleed (4:3);
    - photo: a link to `/rooms/<slug>` (aria-hidden and tabindex -1, since the name link is the real one), with
      `.m-zoom`, `data-reveal="unveil"`, the sample `Badge` and "N photos" when there are 2 or more. A second photo
      crossfades in on hover (`.room-row-alt`, motion.css). The image is wrapped in
      `<ViewTransition name={"room-photo-" + slug} share="morph" default="none">`;
    - text column (`data-reveal="up"`):
      - `01 / 04`;
      - h2 name link (`text-5xl font-heading`; turns to `text-primary` on hover or focus-within);
      - `.room-tagline` in italic `text-bronze dark:text-brass`, only when set;
      - description;
      - up to six inclusions with icons, then "+N more" linking to `#included`;
      - `RoomRate` (`text-3xl`);
      - the link "Explore the room" with `m-nudge` and an arrow, then a quiet link "or request it now" to
        `/book?room=<slug>`.
  - **`page.tsx`**: `InteriorShell overlay`, `RoomsHero`, then
    `<Section id="rooms" aria-labelledby="rooms-heading">` with an sr-only h2 "Our rooms" and `RoomCollection`.
    The comparison table stays as it is. Metadata stays the same.
  - **`motion.css`**: a new block "Rooms (RoomsHero, RoomRow)" for the second-photo crossfade, and add it to the
    index comment.
  - **`app.css`**: `::view-transition-group(.morph){animation-duration:450ms}`, plus a reduced-motion rule setting
    `::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*)` to `animation-duration: 0s`.
- [ ] **Step 4: Run the rooms, navbar and staff-tools e2e specs, then `npm test`, lint and tsc.** Expected: PASS.
- [ ] **Step 5: Commit**: `git commit -m "/rooms: the editorial layout, with a photo opening, filters and room rows"`

---

### Task 6: The room page: gallery, amenities, request panel, other rooms, closing band

**Files:**
- Create: `src/components/rooms/RoomGallery.tsx` (client), `src/components/rooms/RoomAmenities.tsx`,
  `src/components/rooms/RoomRequestPanel.tsx` (client), `src/components/rooms/RoomInvite.tsx` (closing band)
- Modify: `src/app/(website)/rooms/[slug]/page.tsx`, `src/components/rooms/Rooms.tsx` (remove `RoomCard`'s
  `compact` branch once nothing uses it), `src/app/motion.css` (Rooms block)
- Test: `e2e/pages.spec.ts`, `e2e/book.spec.ts`

**Interfaces:**
- Consumes: `roomPhotos`, `stayEstimate`, `amenityIcon` (Task 3); `PhotoViewer` (Task 4); `AmenityIconGlyph` and the
  view-transition name (Task 5); `dateError`, `addDaysISO`, `hotelToday`, `MAX_DAYS_AHEAD`, `MAX_NIGHTS`,
  `displayDate`, `rateParts` (reservation.ts); `REQUEST_COPY`, `replyPromise`; `ContactActions`.
- Produces: `RoomRequestPanel({ room, responseTime })`; `RoomGallery({ room })`; `RoomAmenities({ items })`.

- [ ] **Step 1: Update and add the e2e tests** in `pages.spec.ts`
  - "a room page's photo drifts…": keep it. The main gallery photo frame keeps the `room-detail-photo` hook, with
    `overflow-clip` and an `m-parallax` image.
  - "a room page has its facts…": "Other rooms" now has links named for each room (for example
    `getByRole("link", { name: /Deluxe Room/ })` within the "Other rooms" section) leading to `/rooms/deluxe-room`.
    The rest stays.
  - New "the Suite's gallery shows both photos and opens the viewer":
    - "View all 2 photos" opens the dialog "Suite photo viewer";
    - ArrowRight shows "Suite sitting area. Photo 2 of 2";
    - Esc closes it and focus returns to the button.
  - New "the request panel estimates the room charge and hands the stay to /book":
    - on `/rooms/deluxe-room`, fill check-in (40 days ahead) and check-out (+2);
    - the panel shows "2 nights" and "₹8,000" with "+ GST", and not "%";
    - set rooms to 3: guests shows 3;
    - "Request this room" goes to
      `/book?room=deluxe-room&checkin=…&checkout=…&guests=3&rooms=3`, and `/book` shows those values (use the
      field labels from book.spec.ts).
  - New "a check-out before check-in disables the request": the message "Check-out must be after check-in." shows
    and the button is disabled.
  - New "with JavaScript off, the panel still sends the stay to /book"
    (`test.use({ javaScriptEnabled: false })`): fill the dates and submit; the URL carries `room` and the dates.
- [ ] **Step 2: Run** `npm run test:e2e -- e2e/pages.spec.ts -g "room page|request panel|gallery shows|check-out before|JavaScript off"`.
  Expected: the new tests FAIL.
- [ ] **Step 3: Implement**
  - **`page.tsx` order**, inside `InteriorShell reserve={reserve} footerInvite={false}`:
    1. `PageCrumbs`;
    2. `RoomGallery`;
    3. a grid `lg:grid-cols-[minmax(0,1fr)_24rem]` with areas "intro panel / rest panel":
       - intro: the eyebrow "Stay with us", the h1 name with `pageTitleClass`, the tagline (when set) and
         `room.text`;
       - panel: `RoomRequestPanel`, sticky at `lg` (`top: calc(var(--header-h) + 2rem)`);
       - rest, in order:
         - the facts row (`roomFacts(room)` as a 4-column `dl`, only when non-empty);
         - "In the room" (`RoomAmenities` plus the quote note, `id="included"`);
         - "Around the hotel" (today's sentence);
         - "Good to know" (today's policies and link);
    4. "Other rooms": up to three links on `bg-band`, each with photo (3:2, `.m-zoom`, the view-transition name),
       name, `RoomRate` and an arrow;
    5. `RoomInvite`.

    Below `lg`, the order is intro, panel, rest.
  - **`RoomGallery`**:
    - layouts: one photo is a single wide frame; two are `2fr 1fr`; three or more are `2fr 1fr` with the first
      spanning two rows;
    - height `clamp(20rem, 38vw, 35rem)`;
    - each frame is a button opening `PhotoViewer` at its index (label "<name> photo viewer");
    - "View all N photos" (outline, over the corner) when N > 1;
    - below 601px the frames become a horizontal scroll-snap strip with a "1 / N" counter;
    - the first frame carries `room-detail-photo`, the `ViewTransition` name and the sample `Badge`; its
      `<Image>` is `preload`, `loading="eager"` and `m-parallax`.
  - **`RoomAmenities`**: a `ul` grid (3 columns from 601px, 2 below), each item an `AmenityIconGlyph` (28px, bronze
    or brass in dark) over its text, ruled with `border-b`; `data-reveal-group="up"`.
  - **`RoomRequestPanel`**:
    - a GET form to `/book` with a hidden `room`;
    - the rate block (`RoomRate`, `text-4xl`);
    - check-in and check-out `Input type="date"` with `StayBar`'s min, max and one-night suggestion;
    - guests (1–20) and rooms (1–10) steppers: `−`/`+` buttons named "Fewer guests" / "More guests" and so on,
      with an `output` and a hidden input each. Raising rooms above guests raises guests;
    - an `aria-live` estimate from `stayEstimate`: "8 Jan – 10 Jan · 2 nights" and "Room charge ₹8,000 + GST",
      with `REQUEST_COPY.estimateNote`. With no dates: "Choose your dates to see an estimate for your stay." With
      a date error, `dateError()`'s message, and the submit is disabled;
    - submit: "Request this room" (`variant="cta"`, `data-reserve-cta`) with an arrow;
    - a status line with a brass dot: "We check availability for your dates and reply. " +
      `REQUEST_COPY.notHeld` + the reply time when set;
    - `ContactActions` with "Hello, I'd like to ask about the <name>.".

    Before hydration it renders with empty dates and guests 2 / rooms 1, so the form works without scripts.
  - **`RoomInvite`**: a `.night` section with a brass hairline frame (`before:` inset border):
    - eyebrow "Your stay in Sarnath", h2 "Tell us your dates. We'll reply with your room and rate.";
    - "Request this room" as an outline button (the panel holds this view's filled button; the band is a
      different view, but keep `outline` so a short page never shows two filled buttons);
    - WhatsApp and Call as `ContactActions`;
    - `REQUEST_COPY.notHeld`;
    - `data-reveal="fade"`.
  - **`motion.css`** Rooms block: the gallery frames unveil in order (`data-reveal-group="unveil"` on the
    grid). No new keyframes unless needed.
- [ ] **Step 4: Run the room-page e2e tests, then the full `npm run test:e2e`, `npm test`, lint and tsc.**
  Expected: PASS.
- [ ] **Step 5: Commit**: `git commit -m "Room pages: a gallery with a viewer, amenity icons, a request panel and a closing invitation"`

---

### Task 7: Docs and final checks

**Files:**
- Modify: `CLAUDE.md`. Describe `/rooms` and the room page (overlay opening, filters, rows, gallery and viewer,
  request panel, `RoomInvite`), the two new room fields (`tagline`, `photos`, `ROOM_PHOTOS`, not in
  `STORED_ROOMS`), `src/lib/rooms.ts`, `PhotoViewer`, and the view-transition morph.

- [ ] **Step 1: Update CLAUDE.md** (keep its style: one dense paragraph per area; edit the existing rooms sentences
  rather than adding a new section).
- [ ] **Step 2: Run everything**: `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`,
  `npm run build`, `npm run test:e2e`. Expected: all green; note the test counts.
- [ ] **Step 3: Look at it running** (`npm run dev` in the worktree, using a free port): `/rooms` and
  `/rooms/suite` at 1440, 900 and 390 wide, in light and dark. Check there is no horizontal overflow at 320.
- [ ] **Step 4: Commit**: `git commit -m "Docs: the rooms pages, their helpers and the two new room fields"`
