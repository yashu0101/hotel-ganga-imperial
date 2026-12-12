# Team section, hall & package pages, room services and enquiry-form fixes: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the hotel's founder, managers and front desk in their own section with Call/WhatsApp buttons, give the banquet halls and banquet packages their own detailed pages (staff can add more halls), show each room's services on the rooms list, and fix the problems found in the request form.

**Architecture:** Halls become a new admin collection on the generic `collection()` code (like Team), seeded once with the two halls the hotel confirmed. Pages stay server components with `revalidate = 300`; hall pages are built per slug like `/rooms/[slug]`. A request for a hall is stored as `roomType = "Banquet hall - <hall name>"`, beside the existing `"Banquet hall"` and `"Banquet - <package>"` values, so no booking columns change.

**Tech Stack:** Next.js 16.4 app router, React 19.3, plain CSS, JSON store / Postgres (Neon), node:test unit tests, Playwright e2e.

**Spec:** No separate design doc: the user opted out of the design conversation ("go ahead"). The decisions are below; read `CLAUDE.md` first.

## Decisions (from the conversation, 2026-12-12)

- The travel site (`D:\Clinet_Projects\atlas-tours\src\components\Team.tsx`) is the model for the team section: one row per person, photo on one side (alternating), role label, name, short bio, phone, then the connect buttons. Photos without a picture show initials.
- "A key to connect" = per-person buttons: **Call** (always, when a phone is set) and **WhatsApp** (only when the person's `whatsapp` switch is on in Admin → Team).
- The section goes on the home page (as on the travel site) and replaces the card grid on `/contact` (same component).
- Never invent facts. Hall area, seating styles, hall names and real photos are unknown: those fields ship empty (hidden from guests) and the hall photo is flagged as representative. The final report lists what the hotel still has to supply. Anything new beyond the confirmed facts is proposed to the user in the terminal, not added.
- Keep the GM's number as the hotel site has it (+91 6388360881); the travel site's different number is reported to the user, not changed.
- Reservations are requests: no copy may promise availability, confirmation or a discount.

## Global Constraints

- Before calling a task done, run in its worktree: `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`, and `npm run test:e2e` (with `E2E_PORT` set to the task's port, see each task). All must pass.
- Public site copy is English only; every admin string goes in `src/lib/i18n.ts` in both `en` and `hi`.
- Admin routes use `adminCollectionRoute()`; every admin write revalidates via that helper. Unknown fields are rejected by the schema in `src/lib/validation.ts`.
- New imports in a module under unit test must be added to that test's `mocks` map in `tests/reservation.test.mjs`.
- Styles: `src/app/hospitality.css` for the new public sections, `src/app/admin/admin.css` for admin; avoid generic class names that `globals.css` already uses.
- Commit only the files you changed (`git add <paths>`), never `git add -A`. End commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A JSON store or Postgres database from before this change (team rows without `bio`/`whatsapp`, no halls table): it must keep working and pick up the defaults once, without bringing back people or halls staff deleted.
2. A hall renamed or switched off after a guest opened `/book?type=banquet&hall=<slug>`: the form must fall back to "Not sure yet" and the server must refuse a hall that is no longer active with the usual "Please choose an available room or enquiry type." message.
3. A new hall added in the admin after the build: `/celebrations/halls/<new-slug>` must render without a rebuild (dynamic params on, revalidate 300) and appear in the sitemap and on `/celebrations`.
4. Two halls given the same address, or a hall named so its slug is empty: 409 with a clear message, or the schema's "must contain letters or numbers".
5. A person with no phone, or `whatsapp` on but no phone: no broken `tel:`/`wa.me` links (use `telHref`/`whatsappHref`, which return "" for unusable numbers).

---

## Execution layout

Wave 1 runs four tasks in parallel, each in its own worktree branched from `feat/team-venues-enquiry`. They are then merged into `feat/team-venues-enquiry`, and Task 5 runs on the merged result. Each worktree has its own `node_modules` and its own e2e port.

| Task | Worktree / branch | E2E_PORT |
|---|---|---|
| 1 Enquiry form fixes | `.claude/worktrees/tv-enquiry` / `tv/enquiry` | 3101 |
| 2 Team section | `.claude/worktrees/tv-team` / `tv/team` | 3102 |
| 3 Halls storage + admin | `.claude/worktrees/tv-halls` / `tv/halls` | 3103 |
| 4 Room services on the rooms list | `.claude/worktrees/tv-rooms` / `tv/rooms` | 3104 |
| 5 Hall & package pages + hall choice in requests | `feat/team-venues-enquiry` after merging 1–4 | 3100 |

---

### Task 1: Request-form fixes (`/book`)

**Files:**
- Modify: `src/lib/reservation.ts` (add `emailError`; `contactError` uses it)
- Move: `src/app/book/page.tsx` → `src/app/book/BookingRequest.tsx` (`git mv`, still `"use client"`), new server `src/app/book/page.tsx`
- Modify: `src/components/Dining.tsx` (its `/book?type=dining` button)
- Test: `tests/reservation.test.mjs`, `e2e/book.spec.ts`

**Interfaces:**
- Produces: `emailError(value: unknown): string` in `reservation.ts` ("" when empty or valid, else `"Enter a valid email address, or leave it blank."`). `BookingRequest({ initialSearch }: { initialSearch: string })` client component; Task 5 extends it with halls.

Fixes, each with its test:

- [ ] **Step 1: Unit tests (fail first).** `emailError("a@b")` → the message; `emailError("")` → `""`; `emailError("guest@example.com")` → `""`; `contactError({ name: "A", mobile: "+91 98765 43210", email: "a@b" })` → same message.
- [ ] **Step 2: E2E tests (fail first)** in `e2e/book.spec.ts`:
  - `email without a dot is flagged on the field`: fill a valid room request with email `a@b`, send → `#email` has `aria-invalid="true"`, an error text "Enter a valid email address" is visible next to the field and has focus on `#email`; no request receipt.
  - `a name of only spaces is flagged on the field`: name `"   "` → `#name` (check the real id) is invalid and focused, error "Enter your full name."
  - `check-out cannot be the arrival day`: after choosing an arrival date D, `#departure` has `min` = D + 1 day (also for `?type=banquet`, where it is optional).
  - `an invalid offer code is shown once`: send with code `NOPE` → the code error appears under the field only; the side panel shows no copy of it. Changing a date clears the code error.
  - `banquet link opens the celebration form before scripts run`: with `javaScriptEnabled: false`, `/book?type=banquet` HTML has the "A celebration" type selected (check `checked` on its radio).
  - `dining request is sent`: `/book?type=dining`, fill and send → receipt shows "Dining".
  - `package link pre-selects the package and sends`: `/book?type=banquet&package=Banquet%20-%20Gold` → the Gold option is checked; send → receipt shows "Gold".
- [ ] **Step 3: Implement.**
  - Name and email are checked in the browser with `contactError`'s rules (trimmed name; `emailError`) before sending, shown under their fields like the phone error (`aria-invalid`, `aria-describedby`, `role="alert"`), and the first invalid field in reading order gets focus.
  - When the server returns `field: "couponCode"`, show it only under the code field (do not also set the panel error). Clear `couponProblem` when either date changes.
  - `#departure` `min` = `addDaysISO(checkin, 1)` (or tomorrow when no arrival yet).
  - Dining hint text: `"A table or a group meal (up to 20 guests)"`; the server limits stay as they are.
  - Room estimate: when `guests > 2 × rooms`, show under the estimate: `"This estimate assumes up to two guests per room. The hotel will confirm the rooms your party needs."`
  - First paint: the new server `page.tsx` awaits `searchParams` and passes the query string as `initialSearch`; `BookingRequest` uses it for the server snapshot of `useSearch` (so `?type=banquet|dining` is right in the HTML). Keep the page's metadata wherever it lives today (check `src/app/book/layout.tsx`).
  - `Dining.tsx`: the request button becomes `next/link` `<Link>` with `data-reserve-cta` (hides the mobile bar like the other reserve buttons).
- [ ] **Step 4: Run** `npm test` and `E2E_PORT=3101 npm run test:e2e` → all pass. Then lint, `tsc`, `format:check`, build.
- [ ] **Step 5: Commit** "Fix the request form: field errors for name and email, next-day check-out, one offer-code error, correct first paint for celebration and dining links".

### Task 2: Team section with Call / WhatsApp buttons

**Files:**
- Modify: `src/lib/types.ts` (`TeamMember`), `src/lib/config.ts` (`DEFAULT_TEAM`), `src/lib/db.ts` (`TEAM` def, `readDB`), `src/lib/validation.ts` (`TEAM_SCHEMA`), `data/db.json` (`teamMembers`), `src/components/admin/collections.tsx` (team fields), `src/lib/i18n.ts`, `src/app/hospitality.css`
- Create: `src/components/Team.tsx` (server component)
- Modify: `src/app/page.tsx` (home), `src/app/contact/page.tsx` (use `<Team>`, drop its own grid and `initials`)
- Test: `tests/reservation.test.mjs`, `e2e/staff-tools.spec.ts` (existing team test must still pass), new `e2e/team.spec.ts`

**Interfaces:**
- Produces: `TeamMember.bio: string` ("" hides it, ≤ 300 chars) and `TeamMember.whatsapp: boolean` (show a WhatsApp button for `phone`). `Team({ members }: { members: TeamMember[] })` renders `<section id="team">` for the active members it is given (callers filter).

- [ ] **Step 1: Unit tests (fail first).**
  - `TEAM_SCHEMA` accepts `bio` of 300 chars, rejects 301 (`"bio must be 300 characters or fewer"`); `whatsapp` must be boolean; defaults `bio: ""`, `whatsapp: false`.
  - JSON store: a stored team member without `bio`/`whatsapp` whose id is in `DEFAULT_TEAM` reads back with the default's values; one not in the defaults reads `bio: ""`, `whatsapp: false`; a stored value (even `""`/`false`) is kept.
  - Postgres: the queries include `ALTER TABLE team_members ADD COLUMN IF NOT EXISTS bio TEXT`, an `UPDATE team_members SET bio = CASE id …` filling the defaults `WHERE bio IS NULL`, then `ALTER COLUMN bio SET DEFAULT ''`; the same three for `whatsapp BOOLEAN` (default `false`). Pattern: the `offers` migrations in `db.ts`.
- [ ] **Step 2: Implement storage, schema, admin.**
  - `DEFAULT_TEAM` bios (from the founder's own travel site, adapted): GM — `"Dinesh makes sure your stay at Hotel Ganga Imperial is comfortable and easy, from the moment you arrive until you leave."`; MD — `""`; Founder — `"Ashfaque started Atlas Tour & Travels in 1983 with one simple aim: to let every traveller feel the real Varanasi, from the ghats at sunrise to the Ganga Aarti at dusk."`; Front desk — `"A dedicated team ensuring a warm welcome at every stay, from your first enquiry to check-out."`. `whatsapp: true` only for `team-front-desk` (+91 96218 50293 is the hotel's WhatsApp number); false for the rest.
  - Same values in `data/db.json`.
  - Admin → Team: `bio` (textarea, full width, placeholder from the GM bio, hint "One or two sentences guests see under the name.") and `whatsapp` (checkbox "Show a WhatsApp button for this number"), en + hi.
- [ ] **Step 3: E2E test (fail first)** `e2e/team.spec.ts`: the home page has a "Meet our team" heading; the front desk row has a link `tel:+919621850293` named like "Call" and a WhatsApp link starting `https://wa.me/919621850293?text=`; the GM row has a Call link and no WhatsApp link; the founder's bio text is visible. `/contact` shows the same section.
- [ ] **Step 4: Build `Team.tsx` and use it.** Use the `frontend-design` skill for the look. Layout per the Decisions: rows alternating photo side on desktop, photo above text under 900 px; square photos via `next/image` (existing `team-*.jpeg`), initials panel when `image` is ""; role as an uppercase label, name `h3`, bio, then a button group labelled `Connect with <name>` containing **Call <phone>** (`telHref`) and **WhatsApp** (`whatsappHref(phone, "Hello, I found you on the Hotel Ganga Imperial website.")`, `target="_blank" rel="noreferrer"`, `NewTabNote`). Heading copy: eyebrow `THE PEOPLE BEHIND YOUR STAY`, h2 `Meet our team`, lead `The people who look after Hotel Ganga Imperial. Call or message them directly.` Respect both themes (use existing CSS tokens) and reduced motion. Home: load `getTeamMembers()` in the existing `Promise.all`, place `<Team>` after `<Gallery />`, before `<GuestClarity />`. Contact: replace its team block with `<Team>`.
- [ ] **Step 5: Run** all checks with `E2E_PORT=3102`. **Commit** "Add the team section to the home page with Call and WhatsApp buttons, editable bios".

### Task 3: Halls storage and Admin → Halls

**Files:**
- Modify: `src/lib/types.ts` (`Hall`, `DB.halls`), `src/lib/config.ts` (`DEFAULT_HALLS`), `src/lib/db.ts`, `src/lib/validation.ts` (`HALL_SCHEMA`), `data/db.json` (`halls`), `src/lib/hotel-content.ts` (launch checklist), `src/app/admin/page.tsx`, `src/components/admin/Sidebar.tsx`, `src/components/admin/collections.tsx`, `src/lib/i18n.ts`, `CLAUDE.md` (storage + admin paragraphs: one line each)
- Create: `src/app/api/halls/route.ts`
- Test: `tests/reservation.test.mjs`, `e2e/staff-tools.spec.ts` (add a halls case)

**Interfaces:**
- Produces:
  ```ts
  export interface Hall {
    id: string; name: string;
    /** Its address: /celebrations/halls/<slug>. Unique. */
    slug: string;
    location: string; capacity: string; area: string; description: string;
    idealFor: string[]; seating: string[]; features: string[];
    image: string;
    /** The photo is representative (shows a disclosure; listed in the launch checklist). */
    sample: boolean;
    active: boolean; position: number; createdAt: string;
  }
  ```
  `getHalls(): Promise<Hall[]>` (sorted by `position`, then `createdAt`), `addHall`, `updateHall`, `deleteHall`, `getHallBySlug(slug: string): Promise<Hall | null>` (active halls only), `HallSlugTakenError extends ConflictError`, `HALL_SCHEMA`, `DEFAULT_HALLS`. Public `GET /api/halls` returns active halls.
- [ ] **Step 1: Unit tests (fail first).**
  - JSON store without `halls` gets `DEFAULT_HALLS`; an existing (even empty) list is kept; deleted halls don't come back; order by position.
  - `addHall` with `slug: ""` takes `slugify(name)`; a slug used by another hall throws `HallSlugTakenError` with message `The address "/celebrations/halls/<slug>" is already used by “<name>”. Choose a different one.`; `updateHall(id, { slug: "" })` keeps the current slug.
  - Postgres: `banquet_halls` is created and filled with `DEFAULT_HALLS` in one `DO $$ … IF to_regclass('banquet_halls') IS NULL` block (copy the `team_members` pattern, list columns as JSON text).
  - `HALL_SCHEMA`: name required ≤ 80; slug (type `slug`, ≤ 80); location ≤ 80; capacity ≤ 60; area ≤ 60; description ≤ 800; idealFor list ≤ 12 × 60; seating list ≤ 12 × 60; features list ≤ 20 × 80; image `imagePath` default `/images/image-48.jpeg`; sample bool default false; active bool default true; position int 0–99 default 0.
  - `/api/halls`: add `"halls"` to the staff-only route loops near `tests/reservation.test.mjs:175` and `:185`; public GET hides inactive halls; a slug clash is a 409.
  - Launch checklist: an active hall with `sample: true` produces `{ group: "content" (use the group sample packages use), key: "hallPhoto", name }`; an inactive one does not.
- [ ] **Step 2: Implement.** `DEFAULT_HALLS` (fixed ids, `createdAt` 2026-12-12):
  1. `hall-fourth-floor`, "Fourth-floor banquet hall", slug `fourth-floor-hall`, location "Fourth floor", capacity "Up to 300 guests", area "", description "Our larger hall, on the fourth floor, for weddings, receptions and large gatherings of up to 300 guests.", idealFor ["Weddings", "Receptions", "Corporate events", "Family functions"], seating [], features ["In-house catering", "AV equipment", "Dedicated event coordination"], image `/images/image-48.jpeg`, sample true, active true, position 1.
  2. `hall-lower-level`, "Lower-level banquet hall", slug `lower-level-hall`, location "Lower level", capacity "Up to 150 guests", area "", description "A smaller hall on the lower level for receptions, meetings and family functions of up to 150 guests.", same idealFor and features, seating [], same image, sample true, active true, position 2.
  (These restate the facts already on the site: two halls, 300 and 150 guests, catering, AV, coordination.)
  Slug handling: wrap add/update like `withFreeCode` for offers. Add `HALLS` to `prepareStorage()`'s list and `"halls"` to the `jsonKey` union.
- [ ] **Step 3: Admin.** Sidebar section `halls` after `banquet` (label "Halls" / "हॉल", existing icon), wired in `admin/page.tsx` like `team`. Fields grouped: name, slug (hint: its address), location, capacity, area, description, idealFor, seating, features, image, sample ("Representative photo"), active, position. Columns: location, capacity, sample tag. Activity-log target label `admin.target.halls` ("Banquet hall" / "बैंक्वेट हॉल"). Launch-checklist item text for `hallPhoto` in en + hi, linking to `#halls`.
- [ ] **Step 4: E2E** in `e2e/staff-tools.spec.ts`: sign in, open Admin → Halls, both default halls are listed; switch one off → `GET /api/halls` no longer returns it; switch it back on.
- [ ] **Step 5: Run** all checks with `E2E_PORT=3103`. **Commit** "Add banquet halls as content staff edit under Admin → Halls".

### Task 4: Room services on the rooms list

**Files:**
- Modify: `src/components/Rooms.tsx`, `src/app/rooms/page.tsx`, `src/app/globals.css` or `hospitality.css` (where `.stay-card` lives)
- Test: `e2e/pages.spec.ts`

- [ ] **Step 1: E2E (fail first)** `rooms list shows each room's services`: on `/rooms`, the Deluxe card shows "Complimentary breakfast" and "Wi-Fi"; the Suite card shows "Butler service"; the comparison table has a column header "Services" and the Suite row lists "Butler service".
- [ ] **Step 2: Implement.** Each room card lists what is included: `services` first, then `inRoom`, as a short list of up to 6 items plus "+N more" linking to the room page (`/rooms/<slug>#included` — check the detail page's section id and add one if missing). Nothing is shown for a room with both lists empty. The comparison table gets a "Services" column (`services` joined with ", ", "–" when empty), shown only when some room has services, like `COMPARE_COLUMNS`. Applies to the home preview cards too. Data is not changed.
- [ ] **Step 3: Run** all checks with `E2E_PORT=3104`. **Commit** "Show each room's services on the rooms list and in the comparison".

### Task 5: Hall and package pages, hall choice in requests (after merging 1–4)

**Files:**
- Modify: `src/app/celebrations/page.tsx` (hub), `src/components/Events.tsx` (home preview only), `src/app/sitemap.ts`
- Create: `src/app/celebrations/halls/[slug]/page.tsx`, `src/app/celebrations/packages/page.tsx`
- Modify: `src/lib/reservation.ts` (`resolveStay`), `src/app/api/book/route.ts`, `src/app/api/bookings/route.ts`, `src/app/book/BookingRequest.tsx`, `src/components/RequestReceipt.tsx` if it labels choices, `src/components/admin/format.ts`, `src/components/admin/BookingForm.tsx`, `src/app/admin/page.tsx` (pass halls), `src/lib/i18n.ts`, `src/app/hospitality.css`, `CLAUDE.md` (public pages list)
- Test: `tests/reservation.test.mjs`, new `e2e/celebrations.spec.ts`

**Interfaces:**
- Consumes: Task 3's `Hall`, `getHalls`, `getHallBySlug`, `GET /api/halls`; Task 1's `BookingRequest`.
- Produces: `HALL_PREFIX = "Banquet hall - "` (in `reservation.ts`, re-used by `admin/format.ts`); `resolveStay(b, rooms, packages, halls: { name: string; active: boolean }[] = [])`.

- [ ] **Step 1: Unit tests (fail first).** `resolveStay` with `roomType: "Banquet hall - Fourth-floor banquet hall"` and that hall active → `stay.event === true`, `roomsRequested === 0`, guests up to 300 accepted; the same hall inactive or an unknown hall name → `"Please choose an available room or enquiry type."`. `/api/book` passes `getHalls()` (add `getHalls` to the test `db` mock). Admin `isRoomStay({ roomType: "Banquet hall - X", roomsRequested: 0 })` is false and `requestType` shows `Hall: X` (en) — load `format.ts` in the test if it isn't yet.
- [ ] **Step 2: E2E (fail first)** `e2e/celebrations.spec.ts`:
  - `/celebrations` lists both halls with their capacity and links to `/celebrations/halls/fourth-floor-hall` and `/celebrations/packages`.
  - The hall page shows its name as h1, location, capacity, "Ideal for" items and features, the "Representative photo" disclosure, and no "Seating" or "Area" heading (both empty).
  - Its "Enquire about this hall" button opens `/book?type=banquet&hall=fourth-floor-hall` with that hall checked; sending shows a receipt naming the hall.
  - `/celebrations/packages` shows each active package with price, capacity and inclusions, the indicative-price note, and buttons with distinct names ("Enquire about the Gold package").
  - `/celebrations/halls/no-such-hall` is a 404.
- [ ] **Step 3: Pages.** Use the `frontend-design` skill; match the site's existing interior pages (`InteriorShell`, `page-intro`, existing tokens).
  - Hub `/celebrations`: intro; "Our banquet halls" cards (photo + disclosure, location, capacity, one-line description, "Hall details" link, "Enquire about this hall" button); "Banquet packages" summary of active packages with a "Compare all packages" link; a three-step "How a celebration request works" (send your date and guest count → the hotel replies with availability and a quote → you confirm directly with the hotel); final reserve button. Metadata description mentions both halls.
  - Hall page: `revalidate = 300`, `generateStaticParams` over active halls, dynamic params allowed, `notFound()` for unknown or inactive; `generateMetadata` with title `"<name> | Hotel Ganga Imperial"` and a description from location and capacity; back link to Celebrations; facts list (Location, Capacity, Area — only non-empty); description; "Ideal for"; "Seating styles" and features lists only when non-empty; note "Capacity, layout and availability for your date are confirmed in the hotel's reply."; buttons "Enquire about this hall" (`Link`, `data-reserve-cta`) and "Call the hotel" (`telHref(SITE_CONFIG.contact.phone)`, hidden when unset); links to the other active halls and to packages.
  - Packages page: every active package as a full card (price, capacity, description, inclusions), the note "Prices and inclusions are indicative and subject to hotel confirmation. Taxes are extra.", each button `Enquire about the <name> package` → `/book?type=banquet&package=…` with `data-reserve-cta`; a closing "Not sure which package?" button to `/book?type=banquet`.
  - Home `Events` preview: keep the intro, link "Explore our halls and packages" to `/celebrations`, its request button becomes `Link` + `data-reserve-cta`. Remove the now-unused full-page branch.
  - Sitemap: `/celebrations/packages` and `/celebrations/halls/<slug>` for active halls.
- [ ] **Step 4: Hall choice in requests.** `BookingRequest` loads `/api/halls` with rooms and packages (same failure handling); the celebration choices become one radio group "Hall or package preference" with "Not sure yet", then the halls (value `HALL_PREFIX + name`, detail: capacity · location), then the packages; `?hall=<slug>` pre-selects that hall once halls load (an unknown or inactive slug falls back to "Not sure yet"); the receipt and summary show the bare hall name. `/api/book` and staff `/api/bookings` pass active halls to `resolveStay`. Admin: `format.ts` treats `HALL_PREFIX` like the package prefix (`requestType` → `admin.opt.hallNamed` "Hall: {name}" / "हॉल: {name}"; `isRoomStay` false); staff `BookingForm` offers the halls as cards between "Banquet hall" and the packages.
- [ ] **Step 5: Run** all checks with the default port. **Commit** "Give the banquet halls and packages their own pages, and let guests choose a hall".

---

## After the tasks

- Whole-branch review (`superpowers:requesting-code-review`), fix what it finds, run every check again (`superpowers:verification-before-completion`), then report to the user: what changed, the open questions for the hotel (hall names, area, seating styles, real photos, package prices, GM's number, WhatsApp for the GM/MD/founder, room facts and missing services such as AC/Wi-Fi/TV for Suite and Family), and the list of things that could still be added to the hall and package pages, for the user to approve before adding.
