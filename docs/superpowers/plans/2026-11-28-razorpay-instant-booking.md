# Instant Room Booking with Razorpay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests book room stays on the website, pay through Razorpay, and are confirmed instantly; the website's own room counts are the only inventory.

**Architecture:**
- Pure engines: `src/lib/inventory.ts` (free units, nightly rates, which bookings occupy a room) and `src/lib/pricing.ts`
  (quote in paise, GST slabs, deposit, refund suggestion). Both are used by the public API, the admin and the storage
  layer.
- `db.ts` gains atomic holds (Postgres advisory lock plus guarded insert; JSON single write), `recordPayment()` and
  refunds.
- `src/lib/razorpay.ts` wraps the REST API with `fetch` and checks signatures.
- New routes: `/api/availability`, `/api/checkout`, `/api/checkout/verify`, `/api/payments/webhook`,
  `/api/bookings/refund`, `/api/occupancy`, plus admin collections for blocks and rate overrides.
- Everything is behind the `onlineBooking` setting; with it off, the site behaves exactly as today.

**Tech Stack:** Next.js 16.4 app router, React 19.3, TypeScript, plain CSS, Neon Postgres (`@neondatabase/serverless` 1.2.1 HTTP driver), Razorpay Orders/Payments/Refunds REST API and Checkout.js, node:test with the transpile-and-mock loader, Playwright 1.65.

**Spec:** `docs/superpowers/specs/2026-11-28-razorpay-instant-booking-design.md`

**Estimate:** 34 working days remaining (range 28–38), about 7–8 weeks for one developer. Per-task estimates are in each heading. The first version said 33 days including Task 0; Task 0 is done, and the revision against the merged code adds about 2 days (public room projection, hidden unpaid holds and the delete guard, typed payment settings, the E2E set-up through the admin API, the admin error body).

## Global Constraints

- **Base:** the launch-review work (settings, activity log, `readJsonObject`, `resolveStay`, Deleted, staff tools) is merged into this branch at `1255bfe` (Task 0, done). Baseline: `npm test` runs 109 tests, all passing. Every file path, line reference and helper below is checked against that commit.
- **Money:**
  - Server-side money is integer **paise**, in every field ending `Paise` and in `PriceQuote`.
  - `baseRate`, `weekendRate`, `RateOverride.rate` and `TaxSlab.upTo` are whole **rupees**, because staff type them.
  - Display goes through `formatINR(paise)` only.
  - The existing `Booking.amount` (always 0) is left untouched. The Razorpay payment id goes in the existing `Booking.paymentId`.
- **Trust:** the server never trusts an amount, rate, discount or availability sent by the browser. It works the price out again from stored data.
- **Public data:** guests never receive `inventory`, `maxGuests`, `baseRate` or `weekendRate`. `GET /api/rooms` (public) and every `Room` a public page loads go through `publicRoom()`/`publicRooms()` (Task 1). Only `/api/availability` exposes prices and "left" counts (3 or fewer).
- **Scope:** instant payment is for room stays only; events, banquet and dining keep the request flow and its "no payment" wording.
- **Master switch:** with `settings.onlineBooking === false`, or Razorpay not configured, every page and route behaves as it does today. Rooms keep `inventory` 0 until the hotel sets it, and the staff overbooking guard (Task 15) only applies to rooms with `inventory > 0`, so staff tools also behave as today. Existing tests stay green; a task that has to change an existing test names it and says why.
- **Unpaid holds:** an online booking whose `paymentStatus` is `pending`, `failed` or `expired` (`isUnpaidHold()`, Task 3) is hidden from staff request lists, the Today queue, badges, the calendar, analytics, the CSV export and `/track` (which answers "not found"), because `getBookings()` and `getBookingByIdAndEmail()` leave it out (Task 4). It still occupies rooms while its hold runs. Paid online bookings show everywhere like any other booking.
- **Deleting paid bookings:** deleting or erasing an online booking with `amountPaidPaise > 0` that is not fully refunded and not `cancelled` is refused with 409 "Cancel and refund it first" (Task 4). The retention purge keeps its current rules.
- **Payment state:** `paymentStatus` values are exactly `"pending" | "paid" | "failed" | "expired" | "refunded" | "partially-refunded"`. Online bookings carry `source: "online"`.
- **Hold:** default 15 minutes (`settings.holdMinutes`, 10–30). Razorpay Checkout `timeout` = `(holdMinutes − 3) × 60` seconds.
- **Webhook events handled:** `order.paid`, `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`. Anything else gets a 200 and is ignored.
- **Environment:**
  - `RAZORPAY_KEY_ID` must start `rzp_test_` or `rzp_live_`.
  - `RAZORPAY_KEY_SECRET` is required.
  - `RAZORPAY_WEBHOOK_SECRET` must be at least 16 characters.
  - `RAZORPAY_API_BASE` is for tests only; the build fails when `VERCEL_ENV=production` and it is set to anything other than `https://api.razorpay.com`.
- **CSP and header changes (and nothing else),** in `next.config.ts` (CSP `:14-25`, headers `:33-34`):
  - `script-src https://checkout.razorpay.com`
  - `frame-src https://api.razorpay.com https://checkout.razorpay.com`
  - `connect-src https://api.razorpay.com https://lumberjack.razorpay.com`
  - `img-src https://cdn.razorpay.com`
  - `Permissions-Policy`: `payment=()` becomes `payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")` (today's `payment=()` blocks the Payment Request API inside the Checkout iframe).
  - `Cross-Origin-Opener-Policy`: `same-origin` becomes `same-origin-allow-popups` (today's value cuts off the bank, 3-D Secure and UPI windows Checkout opens).
- **Logging:** never log guest details, card or UPI details or signatures. Payment logs carry the booking reference and Razorpay ids only.
- **Admin strings:** every admin string goes in `src/lib/i18n.ts`, in en (`translations.en`, from `:7`) and hi (from `:469`). Field labels use the existing `admin.f.<key>` / `admin.h.<key>` / `admin.g.<group>` / `admin.setting.<key>` conventions; the activity log needs `admin.target.<name>` and `admin.action.<action>` (`i18n.ts:405-419`, hi `:866-880`).
- **Admin handlers:** every admin handler uses the helpers in `src/lib/admin-route.ts` (`adminActor()`, `recordChange()`, `shortReference()`, `serverError()`; a `ConflictError` becomes a 409 with its message).
- **Test mocks:**
  - New test files import `load()` and `silentLog` from `tests/load.mjs` (Task 3). `load()` throws `Unexpected dependency: <id>` for any import not in its mocks map.
  - `src/lib/inventory.ts` and `src/lib/pricing.ts` use only `import type`, so they load with no mocks; tests use the real modules (`const inventory = load("src/lib/inventory.ts")`).
  - `db.ts` imports by relative id (`./config`, `./hotel-content`, `./validation`). When it gains `./inventory` (Task 4), all 18 `load("src/lib/db.ts", …)` sites in `tests/reservation.test.mjs` (lines 378, 420, 460, 734, 762, 799, 921, 1296, 1466, 1572, 1798, 1826, 1848, 1985, 2229, 2681, 2724, 2900; one is inside `jsonStore()` at :1296) get `"./inventory": inventory`.
  - The `adminRoute()` helper (`tests/reservation.test.mjs:135-159`) passes the route the mocks `next/server`, `@/lib/admin-route`, `@/lib/db`, `@/lib/validation`, `@/lib/reservation`. Tasks that add a route import add it there: `@/lib/hotel-content` (Task 1), `@/lib/inventory` (Task 3), `@/lib/razorpay` as a stub `{ razorpayConfigured: () => false, razorpayMode: () => null }` (Task 5).
  - Any other new import in a tested module is named in its task with the test lines to update.
- **Verification before a task is done:** `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`. Also run `npm run test:e2e` when `/book`, `/track`, the admin or public pages change.
- **Commits:** none unless the user asks (project convention). Suggest one commit per phase.

## Rulings applied

1. Task 0 is done (merged at `1255bfe`, 109 tests passing); the plan's counts and line references follow that commit.
2. One public projection, `publicRoom()`/`publicRooms()`, strips `inventory`, `maxGuests`, `baseRate`, `weekendRate` from `GET /api/rooms` and from every room a public page loads; only `/api/availability` exposes prices and left counts.
3. Blocks and overrides keep TS fields `from`/`to`; Postgres columns are `from_date`/`to_date` via the `CollectionDef` field map, with the `jsonKey` union, `readDB` defaults and `prepareStorage()` list updated in Task 2.
4. `from < to` is checked by a new optional `refine` callback on `adminCollectionRoute` (PATCH merges with the stored item first), dates are required through a new `required` flag on the `date` rule, and a new `revalidate: false` option keeps blocks and overrides from refreshing public pages.
5. SettingsView's Payments group has its own typed state and save; `GET /api/settings` returns `{ settings, razorpay: { configured, mode } }`.
6. `/api/availability` validates the body directly with `dateError(checkin, checkout, true)` plus the same room and guest checks as `resolveStay` (same messages); online checkout requires an email, the request flow keeps it optional.
7. The seeded E2E DB keeps `onlineBooking` off and no inventory; `e2e/book-instant.spec.ts` signs in, switches it on and sets one room's counts through the admin API, and restores both in `afterAll`. The Razorpay stub is a second `webServer` entry (the config accepts an array in Playwright 1.65).
8. Unpaid holds are hidden from staff lists, Today, badges, the calendar, analytics, CSV and `/track` (`/track` answers "not found"); deleting or erasing a paid, not fully refunded, not cancelled booking is a 409 "Cancel and refund it first"; retention keeps its rules.
9. A booking without `roomId` occupies the room whose current name equals its `roomType`, in `occupies()`/`freeByNight()` and in the hold SQL.
10. `adminRequest` throws `AdminResponseError` carrying `status` and the body; `allowOverbook` goes in `STAFF_BOOKING_FIELDS` and `BOOKING_UPDATE_SCHEMA`; `describeChange` is edited in `src/components/admin/format.ts`.
11. Today's `Permissions-Policy: payment=()` and `Cross-Origin-Opener-Policy: same-origin` would block Checkout, so both change (Global Constraints), verified in test mode on a Preview deploy (Task 20).
12. Every task that adds an import to a tested module names the test mocks to update (db.ts load sites, `adminRoute()`, the cron test, the bookings and settings route tests).

## Review Focus

- **Two guests pay for the last room at the same moment:** exactly one hold succeeds; the other is told the room has just gone before Razorpay opens. Covered by Task 4's JSON test and Task 19's Postgres concurrency test.
- **Payment arrives after the hold expired** (slow UPI approval, webhook hours late): confirm if the room is still free, otherwise refund in full automatically. Never a paid guest without a room, never two guests in one room. Covered by Task 9 tests.
- **Webhooks repeat or arrive out of order** (`payment.captured` then `order.paid`, or the webhook before the browser's verify call): exactly one confirmation, one `confirmed` notification, and `amountPaidPaise` counted once. Covered by Task 9 tests.
- **The guest closes the Razorpay window or a payment fails:** "Pay now" reopens Checkout with the same order until the hold expires. No second booking is created, and an expired hold sends the guest back to search. Covered by Task 11's E2E test.
- **Staff change a rate, block or inventory while a guest is paying:** the guest pays the held quote (stored on the booking). Lowering inventory below confirmed bookings is allowed but the grid shows those nights as overbooked. Covered by Task 8 and Task 13 tests.
- **Older requests and unpaid holds:** a confirmed request saved before `roomId` existed still takes a room (matched by name); an abandoned hold never shows up as a request to answer; a paid booking cannot be deleted before it is cancelled or refunded. Covered by Task 3 and Task 4 tests.

---

## Phase 0: Base

### Task 0: Bring the launch-review work into this branch (done)

**Files:** none new.

- [x] **Step 1:** The launch-review work was committed (`fix/review-staff-tools`).
- [x] **Step 2:** It is merged into this branch at `1255bfe` ("Merge branch 'fix/review-staff-tools' into feat/razorpay-instant-booking").
- [x] **Step 3:** `npm ci` and `npm test`: 109 tests pass. This is the baseline every later task keeps green.

---

## Phase 1: Inventory and rates

### Task 1: Room inventory and rate fields, and the public room projection (1.25 days)

**Files:**
- Modify: `src/lib/types.ts` (`Room`, new `PublicRoom`)
- Modify: `src/lib/validation.ts` (`ROOM_SCHEMA`, `validation.ts:105`)
- Modify: `src/lib/db.ts` (`ROOM_FIELDS` `:396`, `ROOM_COLUMNS` `:411`, `normalizeRooms()` `:468`, `roomRow()` `:483`, `prepareRooms()` `:504`)
- Modify: `src/lib/hotel-content.ts` (`publicRoom()`, `publicRooms()`, next to `findRoom()` `:41`)
- Modify: `src/lib/admin-route.ts` (`Collection.publicView`)
- Modify: `src/app/api/rooms/route.ts`
- Modify: `src/app/page.tsx` (`:26`), `src/app/rooms/page.tsx` (`:22`), `src/app/rooms/[slug]/page.tsx` (`:16`, `:21`)
- Modify: `src/components/admin/collections.tsx` (rooms fields `:30`, new "Online booking" group)
- Modify: `src/lib/i18n.ts`
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- Produces: `Room.inventory?: number` (0–200, default 0), `Room.maxGuests?: number` (1–10, default 2), `Room.baseRate?: number` (rupees, 0–1,000,000, default 0), `Room.weekendRate?: number` (rupees, same range, 0 = same as base).
- `ROOM_FIELDS` gains the four keys; `ROOM_COLUMNS` gains `maxGuests: "max_guests"`, `baseRate: "base_rate"`, `weekendRate: "weekend_rate"` (`inventory` keeps its name).
- Postgres columns: `inventory INT DEFAULT 0`, `max_guests INT DEFAULT 2`, `base_rate INT DEFAULT 0`, `weekend_rate INT DEFAULT 0`, added with `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS` in `prepareRooms()`. `roomRow()` maps them with `Number(r.inventory ?? 0)`, `Number(r.max_guests ?? 2)`, `Number(r.base_rate ?? 0)`, `Number(r.weekend_rate ?? 0)`.
- JSON: `normalizeRooms()` adds `room.inventory ??= 0; room.maxGuests ??= 2; room.baseRate ??= 0; room.weekendRate ??= 0` (rooms in `data/db.json` have none of them).
- `type PublicRoom = Omit<Room, "inventory" | "maxGuests" | "baseRate" | "weekendRate">` in `types.ts`. `publicRoom(room: Room): PublicRoom` and `publicRooms(rooms: Room[]): PublicRoom[]` in `hotel-content.ts` (type-only imports, so the module still loads with no mocks). A `PublicRoom` is assignable to `Room` (the four fields are optional), so component prop types do not change.
- `adminCollectionRoute` gains `publicView?: (item: T) => unknown`, applied to each item after `publicFilter` on an unauthenticated GET. `src/app/api/rooms/route.ts` passes `publicView: publicRoom`. Admins still get the whole room.
- Public pages call `publicRooms()` right after `getRooms()` and its `hidden` filter. Anything that needs the stripped fields (for example `onlineBookable()` in Task 17) is worked out on the server before projecting.
- Admin editor: field kind `"number"` already exists (`CollectionEditor.tsx:16`, saved with `Number(v)`). Labels `admin.f.inventory`, `admin.f.maxGuests`, `admin.f.baseRate`, `admin.f.weekendRate`, hints `admin.h.*` of the same keys, group `admin.g.onlineBooking`, in en and hi.
- Test mocks: `adminRoute()` route mocks gain `"@/lib/hotel-content": hotelContent` (`hotelContent` is loaded at `tests/reservation.test.mjs:30`).

- [ ] **Step 1: Write the failing test** `"rooms store inventory, guest limit and rates; invalid values are rejected"`.
  - Through `adminRoute("rooms", …)`, a POST with `inventory: 8, maxGuests: 3, baseRate: 4500, weekendRate: 5200` passes exactly those values to `addRoom`.
  - `inventory: -1`, `maxGuests: 0`, `baseRate: 4500.5` and `weekendRate: "5200"` each give 400.
  - Through `jsonStore()` with a stored room that has none of the fields, `getRooms()` returns it with `inventory: 0, maxGuests: 2, baseRate: 0, weekendRate: 0`.
- [ ] **Step 2: Write the failing test** `"guests never receive room inventory or rates"`.
  - `adminRoute("rooms", { getRooms: async () => [{ id: "1", name: "Deluxe Room", hidden: false, inventory: 8, maxGuests: 3, baseRate: 4500, weekendRate: 5200 }, { id: "2", name: "Hidden", hidden: true }] }, false).GET()` returns one room whose keys include none of `inventory`, `maxGuests`, `baseRate`, `weekendRate`.
  - The same route signed in returns both rooms with `inventory: 8`.
  - `hotelContent.publicRoom(room)` keeps `id`, `slug`, `name`, `rate` and drops the four keys.
  - Source check: `src/app/page.tsx`, `src/app/rooms/page.tsx` and `src/app/rooms/[slug]/page.tsx` each contain `publicRooms(`.
- [ ] **Step 3: Run** `node --test --test-name-pattern="rooms store inventory|never receive room inventory" tests/reservation.test.mjs`. Expected: FAIL.
- [ ] **Step 4: Implement** the four `int` rules in `ROOM_SCHEMA`, the storage mapping for both backends, `publicRoom()`/`publicRooms()`, `publicView`, and the three pages.
- [ ] **Step 5: Add** the "Online booking" field group to the rooms editor in `collections.tsx`, with labels and hints in en and hi.
- [ ] **Step 6: Run** `npm test`. Expected: PASS (111 tests).

### Task 2: Room blocks and rate overrides (1.75 days)

**Files:**
- Modify: `src/lib/types.ts` (`RoomBlock`, `RateOverride`, `DB` `:195`)
- Modify: `src/lib/db.ts` (two new `CollectionDef`s; `CollectionDef.jsonKey` `:119`; `readDB()` defaults `:77-86`; `prepareStorage()` list `:747`)
- Modify: `src/lib/validation.ts` (`date` rule `required`, two schemas, `rangeError()`)
- Modify: `src/lib/admin-route.ts` (`Collection.refine`, `Collection.revalidate`)
- Create: `src/app/api/room-blocks/route.ts`
- Create: `src/app/api/rate-overrides/route.ts`
- Modify: `src/lib/i18n.ts` (`admin.target.room-blocks`, `admin.target.rate-overrides`)
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- Produces:
  - `RoomBlock { id; roomId; from; to; units: number; note: string; createdAt }`, where `to` is exclusive and `from < to`.
  - `RateOverride { id; roomId; from; to; rate: number; note: string; createdAt }`.
  - `DB.roomBlocks?: RoomBlock[]` and `DB.rateOverrides?: RateOverride[]`.
  - `CollectionDef.jsonKey` widens to `… | "roomBlocks" | "rateOverrides"`, and both keys join the `data[key] ??= []` list in `readDB()` (otherwise `list()` spreads `undefined`).
  - `ROOM_BLOCKS` (`table: "room_blocks"`) and `RATE_OVERRIDES` (`table: "rate_overrides"`), both `newestFirst: false`, with fields `f("roomId", "room_id")`, `f("from", "from_date")`, `f("to", "to_date")`, `f("units")` or `f("rate")`, `f("note")`. `from` and `to` are reserved words in Postgres and `collection()` does not quote column names (`db.ts:262-265`), so the columns are never named `from`/`to`.
  - Postgres tables created by `CollectionDef.migrations`: `CREATE TABLE IF NOT EXISTS room_blocks (id TEXT PRIMARY KEY, room_id TEXT NOT NULL, from_date TEXT NOT NULL, to_date TEXT NOT NULL, units INT NOT NULL, note TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT NOW())`, and the same for `rate_overrides` with `rate INT NOT NULL`. Dates are TEXT, like `bookings.checkin`.
  - `prepareStorage()` iterates `[ENQUIRIES, OFFERS, BANQUET, DINING, REVIEWS, ROOM_BLOCKS, RATE_OVERRIDES]`, so `/api/seed` creates both tables up front.
  - `getRoomBlocks()`, `addRoomBlock()`, `updateRoomBlock()`, `deleteRoomBlock()`, and `getRateOverrides()`, `addRateOverride()`, `updateRateOverride()`, `deleteRateOverride()`, from `collection()`.
  - `validation.ts`: the `date` rule becomes `{ type: "date"; required?: boolean }`. `check()` gives `${key} is required` for `""` when `required`; `parseInput()`'s missing-field branch (`validation.ts:87-92`) treats a required `date` like a required `string`.
  - `ROOM_BLOCK_SCHEMA`: `roomId` string ≤80 required; `from`/`to` `{ type: "date", required: true }`; `units` int 1–200 (default 1); `note` ≤200.
  - `RATE_OVERRIDE_SCHEMA`: the same, but `rate` int 1–1,000,000 (default 1) instead of `units`.
  - `rangeError(data: Record<string, unknown>): string | null` returns `"to must be after from"` unless `String(data.from) < String(data.to)`.
  - `Collection<T>` in `admin-route.ts` gains `refine?: (data: Record<string, unknown>) => string | null` and `revalidate?: boolean` (default true). POST calls `refine(parsed.data)`; PATCH loads the stored item (`(await c.list()).find(i => itemId(i) === id)`, 404 when missing, only when `refine` is set) and calls `refine({ ...stored, ...parsed.data })`. A non-null result is a 400 with that message. `refreshPublicPages()` runs only when `c.revalidate !== false`.
- Both routes are one-liners over `adminCollectionRoute()`: `name: "room-blocks"` / `"rate-overrides"`, `logNames: false` (items have a `note`, not a name), `refine: rangeError`, `revalidate: false`, no `publicFilter` (GET is admin-only).
- Activity log: en and hi `admin.target.room-blocks` ("Room block") and `admin.target.rate-overrides` ("Rate override").

- [ ] **Step 1: Write the failing test** `"blocks and rate overrides are admin-only, validated and stored with declared fields only"`.
  - Unauthenticated GET or POST gives 401.
  - A valid block gives 201 with `{ item }`, and `revalidated` stays empty.
  - `from >= to` gives 400 with `"to must be after from"`; a PATCH of `to` alone that ends before the stored `from` gives the same 400.
  - `from: ""`, a missing `to`, and `units: 0` each give 400.
  - An unknown field gives 400.
- [ ] **Step 2: Write the failing test** `"blocks and overrides use from_date and to_date columns and start empty in an older JSON file"`.
  - Through `jsonStore({ bookings: [], config: { rooms: [] } })`, `getRoomBlocks()` and `getRateOverrides()` return `[]`.
  - With a fake `sql.query` (as at `tests/reservation.test.mjs:1458`), `addRoomBlock()`'s INSERT text contains `from_date, to_date` and no bare `from,`.
- [ ] **Step 3: Run** the tests. Expected: FAIL.
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run** `npm test`. Expected: PASS.

### Task 3: Inventory and rate engine (1.5 days)

**Files:**
- Create: `src/lib/inventory.ts` (type-only imports from `./types`)
- Create: `tests/load.mjs`. Move `load()` and `silentLog` here from `tests/reservation.test.mjs:9-28`, which then imports them. `package.json`'s `test` glob (`tests/*.test.mjs`) does not match it.
- Modify: `tests/reservation.test.mjs` (`const inventory = load("src/lib/inventory.ts")` near the top; `"@/lib/inventory": inventory` in the `adminRoute()` route mocks)
- Test: `tests/inventory.test.mjs`

**Interfaces:**
- Produces (all pure; dates are `YYYY-MM-DD`):
  - `stayNights(checkin: string, checkout: string): string[]`: each night from checkin up to (not including) checkout.
  - `isWeekendNight(night: string): boolean`: Friday or Saturday, computed in UTC from the ISO date.
  - `isUnpaidHold(b: Pick<Booking, "source" | "paymentStatus">): boolean`: `source === "online"` and `paymentStatus` is `pending`, `failed` or `expired`.
  - `occupies(b: Booking, now: Date): boolean`: the spec's decision 4. Not in Deleted, `(b.roomsRequested ?? 1) > 0`, and either `bookingStatus` `confirmed`/`checked-in`, or `source === "online" && paymentStatus === "pending" && holdExpiresAt > now`.
  - `bookingMatchesRoom(b: Pick<Booking, "roomId" | "roomType">, room: Pick<Room, "id" | "name">): boolean`: `b.roomId ? b.roomId === room.id : b.roomType === room.name`. Requests saved before `roomId` existed match the room's current name (rooms keep no earlier names).
  - `freeByNight(input: { room: Pick<Room, "id" | "name" | "inventory">; blocks: RoomBlock[]; bookings: Booking[]; checkin: string; checkout: string; now: Date; ignoreBookingId?: string }): { night: string; inventory: number; blocked: number; used: number; free: number }[]`. A booking counts `b.roomsRequested ?? 1` units on each night it covers (`checkin <= night < checkout`) when `occupies()` and `bookingMatchesRoom()` hold. `free` may be negative (overbooked).
  - `availableUnits(input: same as freeByNight): number`: the minimum of `free` across nights, floored at 0.
  - `rateForNight(room: Pick<Room, "id" | "baseRate" | "weekendRate">, overrides: RateOverride[], night: string): number`: rupees. Order: the most recently created matching override, else the weekend rate on weekend nights when above 0, else the base rate.
  - `onlineBookable(room: Room, settings: Pick<HotelSettings, "onlineBooking">, razorpayReady: boolean): boolean`.

- [ ] **Step 1: Write the failing tests** in `tests/inventory.test.mjs`:
  - `"stayNights lists each night and excludes check-out"`: `stayNights("2027-01-30","2027-02-02")` equals `["2027-01-30","2027-01-31","2027-02-01"]`.
  - `"only confirmed, checked-in and unexpired holds occupy rooms"`: a pending request without a hold, a cancelled booking, a booking in Deleted, a checked-out booking, an expired hold and an event (`roomsRequested: 0`) occupy nothing. A confirmed booking, a checked-in booking and a hold expiring in 1 minute occupy their rooms.
  - `"a request without roomId occupies the room with the same current name"`: a confirmed `{ roomType: "Deluxe Room" }` with no `roomId` counts for `{ id: "7", name: "Deluxe Room", inventory: 2 }` (`free` 1); one with `roomType: "Old Deluxe"` does not; one with `roomId: "8"` and `roomType: "Deluxe Room"` does not.
  - `"free units subtract blocks and bookings on every night; the stay uses the tightest night"`: with inventory 5, a 2-unit block on night 2 and a 3-room confirmed booking on nights 2–3, `free` is `[5, 0, 2]` and `availableUnits` is `0`.
  - `"ignoreBookingId leaves a booking's own rooms out"`.
  - `"unpaid holds are pending, failed or expired online bookings"`: `isUnpaidHold` is true for those three with `source: "online"`, false for `paid` and for a website request with `paymentStatus: "pending"`.
  - `"rates: latest override, then weekend, then base"`. Base 4500, weekend 5200, overrides created at t1 (6000) and t2 (6500) covering the same night: the overlapped night gives 6500, a Friday 5200, a Tuesday 4500. With `weekendRate` 0, a Friday gives 4500.
  - `"a room is bookable online only with the switch on, Razorpay ready, inventory and a base rate"`.
- [ ] **Step 2: Run** `node --test tests/inventory.test.mjs`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/lib/inventory.ts` and the `tests/load.mjs` move.
- [ ] **Step 4: Run** `npm test`. Expected: PASS, including every existing test after the `load()` move.

### Task 4: Atomic holds, hidden unpaid holds and the paid-delete guard in storage (3 days)

**Files:**
- Modify: `src/lib/types.ts` (`Booking` `:79-106`)
- Modify: `src/lib/db.ts` (imports `./inventory`; `NewBookingOptions` `:660`, `mapBookingRow()` `:665`, `prepareBookingExtensions()` `:704`, `getBookingByIdAndEmail()` `:755`, `getBookings()` `:830`, `deleteBooking()` `:928`, `eraseBooking()` `:968`)
- Modify: `src/app/admin/page.tsx` (`bookingRow()` `:80` keeps `staff: b.source === "staff"`; nothing else)
- Test: `tests/reservation.test.mjs` (the JSON store through `jsonStore()`, and the Postgres statement shape with a fake `sql`, as in `"Postgres saves the booking and event in the same transaction"` at `:754`)

**Interfaces:**
- `Booking` gains:
  - `source?: "staff" | "online"`, `holdExpiresAt?: string`, `orderId?: string`
  - `price?: PriceQuote` (from Task 5; declare `price?: unknown` here and narrow it in Task 5 if Task 5 is not done yet)
  - `amountTotalPaise?`, `amountDuePaise?`, `amountPaidPaise?`, `amountRefundedPaise?`: numbers
  - `refunds?: Refund[]`, where `Refund { id: string; amountPaise: number; status: "pending" | "processed" | "failed"; createdAt: string }`
  - the widened `paymentStatus` (Global Constraints)
- The existing `paymentId` holds the Razorpay payment id; `amount` is not used.
- `mapBookingRow()` maps `source` as `r.source === "staff" || r.source === "online" ? r.source : undefined`, and the new columns; BIGINT arrives from Neon as a string, so each `*_paise` column is mapped with `Number(… ?? 0)`. `NewBookingOptions.source` stays `"staff"`. No `switch` on `source` or `paymentStatus` exists in `src`, so the widening is type-safe; the CSV "Added by" column becomes three-way in Task 14.
- New Postgres columns on `bookings`: `hold_expires_at TIMESTAMPTZ`, `order_id TEXT DEFAULT ''`, `price JSONB`, `amount_total_paise BIGINT DEFAULT 0`, `amount_due_paise BIGINT DEFAULT 0`, `amount_paid_paise BIGINT DEFAULT 0`, `amount_refunded_paise BIGINT DEFAULT 0`.
- New table `payment_refunds (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, amount_paise BIGINT NOT NULL, status TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())`.
- All of these go in `prepareBookingExtensions()` as tagged-template `sql\`ALTER TABLE …\`` statements, like the existing ones.
- Produces:
  - `class SoldOutError extends ConflictError`
  - `class PaidBookingError extends ConflictError` with message `"Cancel and refund it first"`.
  - `holdBooking(b: NewBooking & { price: PriceQuote }, opts: { holdMinutes: number; now?: Date }): Promise<Booking>`: saves a `source: "online"`, `paymentStatus: "pending"`, `bookingStatus: "pending"` booking with no outbox row, or throws `SoldOutError`. It has its own INSERT with the new columns (`addBooking`'s column list `:892` is fixed).
  - `setBookingOrder(id: string, orderId: string): Promise<void>`
  - `endHold(id: string, paymentStatus: "failed" | "expired"): Promise<void>`: only changes a booking whose `paymentStatus` is still `pending`.
  - `getBookingByOrderId(orderId: string): Promise<Booking | null>`
  - `getOccupancy({ roomId, from, to }: { roomId?: string; from: string; to: string }): Promise<{ rooms: Room[]; blocks: RoomBlock[]; bookings: Booking[] }>`: the bookings that overlap `[from, to)`, unpaid holds included, for the availability API and the admin grid.
- Hidden unpaid holds: `getBookings()` (every query shape: `{}`, `{ since }`, `{ before, limit }`, `{ staysFrom, staysTo }`, `{ deleted: true }`) and `getBookingByIdAndEmail()` leave out unpaid holds. Postgres adds `AND NOT (source = 'online' AND payment_status IN ('pending', 'failed', 'expired'))` to each query; JSON filters with `!isUnpaidHold(b)`. Every admin view (Requests, Today, badges, calendar, analytics) and the CSV export read `getBookings()`, so none of them changes; `/track` gets its usual 404.
- Paid-delete guard: `deleteBooking(id)` and `eraseBooking(id)` throw `PaidBookingError` when the booking has `source === "online"`, `amountPaidPaise > 0`, `amountRefundedPaise < amountPaidPaise` and `bookingStatus !== "cancelled"`. Postgres reads `source, booking_status, amount_paid_paise, amount_refunded_paise` first, then runs today's statement. The bookings DELETE route needs no change: `serverError()` turns the `ConflictError` into a 409 with the message. `purgeRequestsBefore()` and `purgeDeletedBefore()` keep their current rules.

**Postgres hold algorithm** (one `sql.transaction([...])`, since the HTTP driver is non-interactive; both statements are tagged templates like `addBooking`, so the fake at `tests/reservation.test.mjs:754` records them as `strings.join("?")`):
1. `SELECT pg_advisory_xact_lock(hashtext('room:' || ${roomId}))`
2. `INSERT INTO bookings (…) SELECT … WHERE (SELECT MIN(r.inventory - blocked - used) FROM rooms r, generate_series(${checkin}::date, ${checkout}::date - 1, '1 day') AS n(night) WHERE r.idx::text = ${roomId} …) >= ${roomsRequested} RETURNING id`
   - Nights are compared as `to_char(night, 'YYYY-MM-DD')` against the TEXT `checkin`/`checkout` columns.
   - `blocked` is `COALESCE(SUM(room_blocks.units), 0)` over blocks with `room_id = ${roomId} AND from_date <= night AND to_date > night`.
   - `used` is `COALESCE(SUM(b.rooms_requested), 0)` over bookings `b` with `b.deleted_at IS NULL AND b.rooms_requested > 0 AND (b.room_id = ${roomId} OR (b.room_id = '' AND b.room_type = r.name)) AND b.checkin <= night AND b.checkout > night AND (b.booking_status IN ('confirmed', 'checked-in') OR (b.source = 'online' AND b.payment_status = 'pending' AND b.hold_expires_at > NOW()))`.
3. No returned row means `SoldOutError`.

**Test mocks:** add `"./inventory": inventory` to all 18 `load("src/lib/db.ts", …)` sites listed in Global Constraints.

- [ ] **Step 1: Write the failing tests:**
  - `"JSON: holds succeed until the last room and then report sold out"`: inventory 2, two holds of 1 room succeed and a third throws `SoldOutError`. After the first hold's `holdExpiresAt` passes (inject `now`), a new hold succeeds.
  - `"JSON: a confirmed request saved without roomId takes a room from the hold count"`: inventory 1 and a confirmed `{ roomType: "Deluxe Room" }` request with no `roomId` on the same nights: the hold throws `SoldOutError`.
  - `"JSON: a hold saves the quoted price and queues no notification"`.
  - `"Postgres: a hold locks the room and inserts only when every night has room"`: the fake `sql` records one transaction of exactly 2 statements. The first contains `pg_advisory_xact_lock`; the second contains `generate_series`, `>=`, `from_date`, `room_type = r.name` and `deleted_at IS NULL`, with the stay's values as parameters.
  - `"endHold only ends holds that are still pending"`.
  - `"unpaid online holds are hidden from staff lists and tracking; paid ones show"`: through `jsonStore()`, online bookings with `paymentStatus` `pending`, `failed` and `expired` are missing from `getBookings()`, `getBookings({ since })`, `getBookings({ before, limit: 50 })` and `getBookingByIdAndEmail()`; a `paid` online booking and a website request with `paymentStatus: "pending"` are present. With a fake tagged-template `sql`, the `getBookings({ since })` query text contains `payment_status IN ('pending', 'failed', 'expired')`.
  - `"a paid online booking cannot be deleted or erased until it is cancelled or fully refunded"`: through `jsonStore()`, `deleteBooking()` on a confirmed booking with `amountPaidPaise: 500000, amountRefundedPaise: 0` rejects with message `"Cancel and refund it first"`; after `bookingStatus: "cancelled"` it succeeds; a confirmed one with `amountRefundedPaise: 500000` succeeds. Through `adminRoute("bookings", { deleteBooking: async () => { throw new ConflictError("Cancel and refund it first"); } }, true)`, DELETE gives 409 with that error.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** both backends. The JSON backend calls `availableUnits()` from Task 3 inside the same synchronous read-modify-write.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

## Phase 2: Pricing

### Task 5: Payment settings and the price quote (2.25 days)

**Files:**
- Modify: `src/lib/types.ts` (`HotelSettings`)
- Modify: `src/lib/hotel-content.ts` (`DEFAULT_SETTINGS` `:11`, `LaunchItem["key"]` `:63-80`, `launchChecklist()` `:99`, `launchItemText()` `:139`)
- Modify: `src/lib/validation.ts` (`SETTINGS_SCHEMA` `:150` and a new `custom` rule type)
- Create: `src/lib/pricing.ts` (type-only imports)
- Modify: `src/app/api/settings/route.ts` (GET shape, the switch guard)
- Modify: `src/app/admin/page.tsx` (settings load `:224`)
- Modify: `src/components/admin/SettingsView.tsx`
- Modify: `src/components/admin/SetupView.tsx` (`FIX_IN` `:23`)
- Modify: `src/lib/i18n.ts`
- Test: `tests/pricing.test.mjs` and `tests/reservation.test.mjs` (settings and checklist)

**Interfaces:**
- `HotelSettings` gains (every new key needs a `DEFAULT_SETTINGS` value, because `SETTING_KEYS` at `db.ts:1192` is `Object.keys(DEFAULT_SETTINGS)`):
  - `onlineBooking: boolean` (default false)
  - `paymentMode: "full" | "deposit"` (default "full")
  - `depositPercent: number` (1–100, default 30)
  - `holdMinutes: number` (10–30, default 15)
  - `taxSlabs: TaxSlab[]` (default `[{ upTo: 7500, percent: 5 }, { upTo: 0, percent: 18 }]`)
  - `taxRatesConfirmed: boolean` (default false)
  - `refundRules: RefundRule[]` (default `[{ daysBefore: 7, percent: 100 }, { daysBefore: 2, percent: 50 }, { daysBefore: 0, percent: 0 }]`)
  - `refundRulesConfirmed: boolean` (default false)
- `TaxSlab { upTo: number /* rupees, 0 = no upper limit, must be last */; percent: number /* 0–28 */ }`
- `RefundRule { daysBefore: number; percent: number }`: sorted by `daysBefore` descending, and the last rule has `daysBefore: 0`.
- `validation.ts`: a new `Rule` variant `{ type: "custom"; parse: (value: unknown) => { value: unknown } | { error: string }; default: unknown }`, used for `taxSlabs` and `refundRules`. `check()` gains `case "custom": return rule.parse(value);`; `fallback()`'s final `return rule.default` covers it.
- `SETTINGS_SCHEMA` adds `onlineBooking`/`taxRatesConfirmed`/`refundRulesConfirmed` boolean, `paymentMode` enum, `depositPercent` int 1–100, `holdMinutes` int 10–30, `taxSlabs` and `refundRules` custom.
- `GET /api/settings` answers `{ settings: HotelSettings; razorpay: { configured: boolean; mode: "test" | "live" | null } }` from `razorpayConfigured()`/`razorpayMode()` (Task 7; stub them until then). `PATCH` keeps `{ item }` and refuses `onlineBooking: true` with 400 "Razorpay is not configured." while `razorpayConfigured()` is false. `admin/page.tsx:224` reads `.settings` into its `HotelSettings` state and keeps `razorpay` in its own state (used by SettingsView and, in Task 16, SetupView).
- Test mocks: `adminRoute()` route mocks gain `"@/lib/razorpay": { razorpayConfigured: () => false, razorpayMode: () => null }`. The existing test `"staff read and change hotel settings through a validated, admin-only API that refreshes the site"` (`tests/reservation.test.mjs:2269`, GET assertion at `:2280`) changes to read `.settings.retentionMonths` and to assert `razorpay` deep-equals `{ configured: false, mode: null }`.
- `pricing.ts` produces:
  - `PriceLine { night: string; ratePaise: number; discountPaise: number; taxPercent: number; taxPaise: number; rooms: number }` (amounts per room)
  - `PriceQuote { lines: PriceLine[]; nights: number; rooms: number; subtotalPaise: number; discountPaise: number; taxPaise: number; totalPaise: number; payNowPaise: number; payAtHotelPaise: number; couponCode: string; couponPercent: number; currency: "INR" }`
  - `taxPercentFor(perRoomNightPaise: number, slabs: TaxSlab[]): number`: the first slab where `upTo === 0 || paise <= upTo * 100`.
  - `quoteStay(input: { room: Room; overrides: RateOverride[]; checkin: string; checkout: string; roomsRequested: number; coupon: Coupon | null; settings: Pick<HotelSettings, "paymentMode" | "depositPercent" | "taxSlabs"> }): PriceQuote`. `Coupon` is `reservation.ts`'s `{ code, title, percent }`; pass `resolveCoupon(…)`'s `.coupon`.
  - `suggestedRefundPaise(b: Pick<Booking, "checkin" | "amountPaidPaise" | "amountRefundedPaise">, rules: RefundRule[], today: string): number`
  - `formatINR(paise: number): string`, e.g. `"₹12,345.50"`, or `"₹12,345"` when the paise part is 0, using the `en-IN` locale.
- Launch checklist:
  - `LaunchItem["key"]` gains `"taxRates" | "refundRules"`, both in group `"policies"` (SetupView's `GROUPS` at `:21` renders only existing groups).
  - `launchChecklist()` adds `taxRates` while `onlineBooking && !taxRatesConfirmed` and `refundRules` while `onlineBooking && !refundRulesConfirmed`.
  - `FIX_IN.taxRates = "settings"` and `FIX_IN.refundRules = "settings"` in `SetupView.tsx`.
  - `admin.check.taxRates` and `admin.check.refundRules` in en and hi, and a `case` for each in `launchItemText()` (its `default` branch reads `CONTACT_LABELS` and would print `undefined`).
  - `admin.setting.<key>` labels (and hints where useful) for all eight new settings in en and hi; `describeChange()` uses them for the activity log.
- SettingsView: the generic `Draft = Record<Key, string>` (`SettingsView.tsx:41-45`) cannot carry booleans, an enum or arrays of objects. So:
  - `toDraft()` builds only the keys listed in `GROUPS` (not `Object.entries(s)`), so the new keys never enter the string draft and `changed` keeps working for the existing groups.
  - The Payments group has its own typed state `PaymentDraft = Pick<HotelSettings, "onlineBooking" | "paymentMode" | "depositPercent" | "holdMinutes" | "taxSlabs" | "taxRatesConfirmed" | "refundRules" | "refundRulesConfirmed">`, its own save button, and PATCHes only its changed keys with real booleans, numbers and arrays.
  - SettingsView gains a prop `razorpay: { configured: boolean; mode: "test" | "live" | null } | null`.

- [ ] **Step 1: Write the failing tests** in `tests/pricing.test.mjs`:
  - `"GST slab follows the discounted per-room nightly rate; ₹7,500 exactly is in the lower slab"`: `taxPercentFor(750000, defaults)` is 5 and `taxPercentFor(750001, defaults)` is 18.
  - `"quote for 2 rooms × 3 nights with a weekend night and 20% offer"`: base 4500 and weekend 5200, with Fri–Sat–Sun nights → lines `[520000, 520000, 450000]` paise. The discount is 20% of each line. Tax is 5% of each discounted line (4160 and 3600 rupees are both ≤ 7500), rounded half-up. `totalPaise` equals `2 × Σ(rate − discount + tax)`, and `payNowPaise` equals `totalPaise` in full mode.
  - `"a discount can move a night into the lower GST slab"`: rate 9000 with 20% off gives 7200, so the night is taxed at 5%.
  - `"deposit mode rounds the deposit up and the rest is payable at the hotel"`: 30% of 1,000,001 paise gives a pay-now of 300,001.
  - `"refund suggestion uses the first rule the cancellation date meets"`: 10 days before arrival gives 100% of paid minus already refunded, 3 days gives 50%, and the arrival day gives 0.
  - `"formatINR"`: `formatINR(1234550)` is `"₹12,345.50"` and `formatINR(1234500)` is `"₹12,345"`.
- [ ] **Step 2: Write the failing test** in `tests/reservation.test.mjs`: `"payment settings are validated and the checklist asks for GST and refund rules while online booking is on"`.
  - Slabs whose last `upTo` is not 0 give 400, and so does `percent: 40`.
  - Refund rules not ending at `daysBefore: 0` give 400.
  - `onlineBooking: true` gives 400 "Razorpay is not configured." with the default `@/lib/razorpay` stub.
  - `hotelContent.launchChecklist(…)` includes `taxRates` and `refundRules` (group `policies`) only while `onlineBooking` is true, and `launchItemText()` of each is a real sentence (no `undefined`).
- [ ] **Step 3: Update** the existing settings test (`:2269`) as described above.
- [ ] **Step 4: Run** both test files. Expected: FAIL.
- [ ] **Step 5: Implement** `pricing.ts`, the settings fields (stored like today's settings: only changed values), the `custom` rule, the GET shape, the switch guard and the checklist items.
- [ ] **Step 6: Add** the "Payments" group to `SettingsView`. It has the switch, the mode and deposit percent, the hold minutes, a slab editor (rows of up-to and percent), a refund rule editor and the two confirmation ticks. The switch is disabled, with the reason shown, while `razorpay?.configured` is false.
- [ ] **Step 7: Run** `npm test`. Expected: PASS.

### Task 6: Public availability API (1.25 days)

**Files:**
- Create: `src/app/api/availability/route.ts`
- Test: `tests/payments.test.mjs`

**Interfaces:**
- Consumes: `getOccupancy()`, `getRooms()`, `getRateOverrides()`, `getSettings()`, `getOffers()`, `dateError()`, `normalizeCoupon()`, `resolveCoupon()`, `availableUnits()`, `onlineBookable()`, `quoteStay()`, `razorpayConfigured()` (Task 7; mock it here).
- Produces: `POST /api/availability` with body `{ checkin, checkout, guests, roomsRequested, couponCode? }`.
  - Validation (no room is chosen yet, so `resolveStay()`, which needs `roomType`/`roomId` and a packages list, is not used): `dateError(checkin, checkout, true)`; `roomsRequested` an integer 1–10, else `"Request between 1 and 10 rooms."`; `guests` an integer 1–20, else `"Enter a guest count between 1 and 20."` (the same messages as `resolveStay()`'s room branch, `reservation.ts:180-188`). Any failure is a 400 `{ error }`.
  - Coupon: `resolveCoupon(offers, normalizeCoupon(couponCode), undefined, { checkin, checkout })`; an `{ error }` answer becomes `couponError` and the quotes are made without a coupon.
  - Answers 200 with `{ onlineBooking: boolean; coupon: Coupon | null; couponError?: string; rooms: { roomId; name; slug; bookable: boolean; left: number | null; quote?: PriceQuote; reason?: "sold-out" | "too-many-guests" | "request-only" }[] }`.
  - `left` is the free count only when it is 3 or fewer, otherwise null, so total inventory is never exposed. No other room field beyond `roomId`, `name` and `slug` is returned.
  - Hidden rooms are never listed.
  - Rate limit: `allowRequest("availability:" + clientKey(req.headers), 30)` (30 per the default 10-minute window).
  - Uses `readJsonObject(req, 2000)`.
- Test mocks: `next/server`, `@/lib/db` (fake `getRooms`, `getRateOverrides`, `getOccupancy`, `getSettings`, `getOffers`), `@/lib/reservation` (real), `@/lib/inventory` (real), `@/lib/pricing` (real), `@/lib/json-body` (real), `@/lib/request-limit` (stub allowing everything), `@/lib/razorpay` (stub).

- [ ] **Step 1: Write the failing test** `"availability lists visible rooms with a full quote, hides inventory above 3 and falls back to request-only"`. With the switch off, every room is `bookable: false, reason: "request-only"` with no quote. With the switch on:
  - a sold-out room has `reason: "sold-out"`;
  - 3 guests in 1 room with `maxGuests` 2 gives `"too-many-guests"`;
  - a room with 2 free has `left: 2`;
  - a room with 9 free has `left: null`;
  - a bookable room's `quote.totalPaise` matches `quoteStay()`;
  - no room entry has an `inventory`, `baseRate` or `weekendRate` key;
  - `roomsRequested: 11` and `guests: 21` each give 400 with the messages above.
- [ ] **Step 2: Run** `node --test tests/payments.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the route.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

## Phase 3: Razorpay

### Task 7: Razorpay client, environment, CSP and headers (1.5 days)

**Files:**
- Create: `src/lib/razorpay.ts`
- Modify: `next.config.ts` (CSP `:14-25`, `Permissions-Policy` `:33`, `Cross-Origin-Opener-Policy` `:34`, and the production guard next to the `DATABASE_URL` guard at `:9`)
- Modify: `.env.example`
- Test: `tests/payments.test.mjs`

**Interfaces:**
- Produces:
  - `razorpayConfigured(): boolean` and `razorpayMode(): "test" | "live" | null`
  - `publicKeyId(): string`
  - `createOrder(p: { amountPaise: number; receipt: string; notes: Record<string, string> }): Promise<{ id: string; amount: number; currency: string; status: string }>`
  - `fetchOrderPayments(orderId: string): Promise<{ id: string; amount: number; currency: string; status: string; order_id: string }[]>`
  - `createRefund(paymentId: string, amountPaise: number, notes: Record<string, string>): Promise<{ id: string; status: string; amount: number }>`
  - `verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean`
  - `verifyWebhookSignature(rawBody: string, signature: string): boolean`
  - All calls use `fetch(base + path, { headers: { Authorization: "Basic " + base64(keyId + ":" + keySecret) }, signal: AbortSignal.timeout(8000), redirect: "error" })`, where `base = process.env.RAZORPAY_API_BASE || "https://api.razorpay.com"`, and paths are `/v1/orders`, `/v1/orders/{id}/payments` and `/v1/payments/{id}/refund`.
  - A non-2xx answer throws `RazorpayError { status: number; code: string }`, from `error.code` in Razorpay's body. It never includes the request body.
  - Signatures use `createHmac("sha256", …)` from `node:crypto`, are hex, and are compared with `timingSafeEqual` after checking lengths.
- Test mocks: `{ "node:crypto": nodeCrypto }`, with `runtime.process` for the env and `runtime.fetch` for the API.

- [ ] **Step 1: Write the failing tests:**
  - `"Razorpay is configured only with a test or live key, a secret and a webhook secret of 16+ characters"`.
  - `"checkout signature is HMAC-SHA256 of order|payment with the key secret; a changed id fails"`: build the expected value with `createHmac` in the test.
  - `"webhook signature covers the exact raw body"`: one changed byte fails.
  - `"createOrder sends paise, INR and the booking receipt with Basic auth to the configured base"`: inject `runtime.fetch` and assert URL, method, the `Authorization` header and the JSON body `{ amount, currency: "INR", receipt, notes }`.
  - `"a Razorpay error becomes RazorpayError without leaking the request"`.
  - `"security headers allow Razorpay Checkout and nothing else"`: read `next.config.ts` as text and assert it contains `https://checkout.razorpay.com` in `script-src`, the `frame-src`, `connect-src` and `img-src` additions, `payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")` and `same-origin-allow-popups`, and no `payment=()`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** `razorpay.ts`.
- [ ] **Step 4: Update** the CSP and the two headers in `next.config.ts` exactly as in Global Constraints. Add the production guard for `RAZORPAY_API_BASE`, and the four variables, with comments, to `.env.example`.
- [ ] **Step 5: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 8: Checkout and verify routes, and `recordPayment()` (2 days)

**Files:**
- Create: `src/app/api/checkout/route.ts`
- Create: `src/app/api/checkout/verify/route.ts`
- Modify: `src/lib/types.ts` (`NotificationJob` `:67`)
- Modify: `src/lib/db.ts` (`recordPayment`, outbox `kind`; the outbox row mappers in `claimNotificationJobs()`/`getNotificationJobs()` `:1011-1090`)
- Test: `tests/payments.test.mjs`, `tests/reservation.test.mjs` (Postgres statement shape)

**Interfaces:**
- Outbox: `NotificationJob.kind?: "requested" | "confirmed" | "refunded"`. Absent means `requested`. Postgres adds `ALTER TABLE notification_outbox ADD COLUMN IF NOT EXISTS kind TEXT DEFAULT 'requested'` in `prepareBookingExtensions()`, and both row mappers read it. A new kind's id is `bookingId + ":" + kind`, inserted with `ON CONFLICT (id) DO NOTHING`. Existing `requested` ids stay the booking id, so the test `"notification failures are retryable, signed and use a stable idempotency key"` (`:853`) is unchanged.
- Produces:
  - `recordPayment(p: { orderId: string; paymentId: string; amountPaise: number; currency: string; now?: Date }): Promise<{ outcome: "confirmed" | "already-paid" | "late-unavailable" | "mismatch" | "unknown-order"; booking: Booking | null }>`
    - Stores the Razorpay payment id in `paymentId` and the amount in `amountPaidPaise`; `amount` is untouched.
    - `mismatch` (amount differs from `amountDuePaise` or the currency isn't INR) changes nothing and is logged as `payment.mismatch`.
    - `already-paid` for the same `paymentId`.
    - If the hold has expired, availability is checked again with `ignoreBookingId`. When the room is short, the booking stays unpaid and the outcome is `late-unavailable`, which tells the caller to refund.
    - In Postgres this is one transaction of tagged-template statements: advisory lock, guarded `UPDATE … RETURNING`, outbox insert.
  - `POST /api/checkout`:
    - Body: the `/api/book` stay and contact fields, plus `couponCode`, plus the `website` honeypot. Read with `readJsonObject(req, 4000)`.
    - Contact: `contactError({ name, mobile, email })` as `/api/book`, and the email is required: a blank one gives 400 "Enter your email address so we can send your payment receipt." (`/track` and Razorpay's prefill need it; the request flow keeps email optional).
    - Stay: `resolveStay(body, rooms, [])` (no packages: an event can never match), then 400 "Online payment is for room stays only." unless `stay.roomId` is set and `!stay.event`. Coupon: `resolveCoupon(await getOffers(), normalizeCoupon(body.couponCode), undefined, stay)`.
    - Rate limit: `allowRequest("checkout:" + clientKey(req.headers), 8)`, its own key, so it does not share `/api/book`'s budget.
    - The room must be `onlineBookable`, and `guests <= maxGuests × roomsRequested`.
    - Then `quoteStay()` → `holdBooking()` → `createOrder({ amountPaise: quote.payNowPaise, receipt: booking.id, notes: { bookingId } })` → `setBookingOrder()`.
    - On a `createOrder` failure: `endHold(id, "failed")` and 502 "Payment could not be started. Please try again."
    - 409 `{ error, soldOut: true }` on `SoldOutError`.
    - 503 `{ error, requestOnly: true }` when the switch is off or Razorpay is not configured.
    - 201 `{ reference, orderId, keyId, amountPaise, currency: "INR", holdExpiresAt, checkoutTimeoutSeconds, quote, prefill: { name, email, contact } }`.
  - `POST /api/checkout/verify`:
    - Body: `{ reference, razorpay_order_id, razorpay_payment_id, razorpay_signature }`.
    - A bad signature gives 400. The order must belong to `reference`.
    - It looks up the payment with `fetchOrderPayments()`. Only a `captured` payment is passed to `recordPayment()`; an `authorized` one answers `{ status: "processing" }`.
    - `late-unavailable` calls `createRefund(full)` and answers `{ status: "refunded" }`.
    - Otherwise `{ status: "confirmed", receipt: { reference, roomType, checkin, checkout, roomsRequested, guests, paidPaise, payAtHotelPaise } }`.
- Test mocks for both routes: `next/server`, `@/lib/db` (fake), `@/lib/razorpay` (fake), `@/lib/reservation` (real), `@/lib/inventory` (real), `@/lib/pricing` (real), `@/lib/json-body` (real), `@/lib/request-limit` (stub), `@/lib/notifications` only if the route imports it.

- [ ] **Step 1: Write the failing tests:**
  - `"checkout holds the room, creates an order for the pay-now amount and returns only what Checkout needs"`.
  - `"checkout never uses a browser-sent amount"`: a body with `amountPaise: 100` still creates an order for the quoted amount.
  - `"checkout requires an email and a room stay"`: a blank email gives 400 with the receipt message; `roomType: "Banquet hall"` gives 400 "Online payment is for room stays only."
  - `"checkout answers 409 when sold out and releases the hold when the order cannot be created"`.
  - `"checkout falls back to request-only with the switch off; the honeypot saves nothing"`.
  - `"verify confirms only a captured payment with a valid signature, once"`: a second identical call gives `already-paid`, the outbox holds one `confirmed` row, and `amountPaidPaise` is counted once.
  - `"verify rejects a signature for another booking's order"`.
  - `"a payment of the wrong amount is not confirmed"`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** `recordPayment()` for both backends, then both routes.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task 9: Webhook, duplicates and late payments (1.5 days)

**Files:**
- Create: `src/app/api/payments/webhook/route.ts`
- Modify: `src/lib/types.ts` (`DB.paymentWebhookEvents?`)
- Modify: `src/lib/db.ts` (`claimWebhookEvent`, `recordRefund`)
- Test: `tests/payments.test.mjs`

**Interfaces:**
- Produces:
  - `claimWebhookEvent(eventId: string): Promise<boolean>`: false when already seen. Postgres uses `payment_webhook_events (id TEXT PRIMARY KEY, received_at TIMESTAMPTZ DEFAULT NOW())` (created in `prepareBookingExtensions()`) with `INSERT … ON CONFLICT DO NOTHING RETURNING id`; JSON uses `DB.paymentWebhookEvents?: string[]` (written with `db.paymentWebhookEvents ??= []`), capped at 5000, newest kept.
  - `recordRefund(r: { bookingId: string; refundId: string; amountPaise: number; status: Refund["status"] }): Promise<Booking | null>`. It upserts by `refundId` and recomputes `amountRefundedPaise` from the processed refunds. `paymentStatus` becomes `refunded` when refunded equals paid, or `partially-refunded` when it is less. The first processed refund queues a `refunded` notification.
  - The route:
    - Reads the raw text with `await req.text()` (not `readJsonObject`, which parses), capped at 64 KB (413 above). Gives 400 without a valid `X-Razorpay-Signature`.
    - Claims `x-razorpay-event-id`, then dispatches:
      - `order.paid` / `payment.captured` → `recordPayment()` (with `late-unavailable` → `createRefund` full + `recordRefund(pending)` + `bookingStatus: "cancelled"`)
      - `payment.failed` → log only; the hold stays until expiry so the guest can retry
      - `refund.processed` / `refund.failed` → `recordRefund()`
    - Always 200 after a valid signature, even for unknown orders, so Razorpay stops retrying. Failures are logged.

- [ ] **Step 1: Write the failing tests:**
  - `"webhook rejects an invalid signature and accepts the exact raw body"`.
  - `"a repeated webhook event changes nothing"`.
  - `"payment.captured then order.paid confirm once"`.
  - `"webhook before the browser's verify call confirms; verify then reports confirmed"`.
  - `"a payment after the hold expired is confirmed while rooms remain"`.
  - `"a payment after the hold expired is refunded in full when the room has gone, and the booking is cancelled"`.
  - `"refund webhooks update the refunded total and status, and queue one refunded notification"`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task 10: Reconciliation and notification payloads (1.5 days)

**Files:**
- Create: `src/lib/payments-reconcile.ts`
- Modify: `src/app/api/cron/notifications/route.ts`
- Modify: `src/lib/notifications.ts` (`deliverNotifications()` body, `:29` onward; no new import)
- Modify: `src/lib/db.ts` (`expiredHolds`)
- Test: `tests/payments.test.mjs`, `tests/reservation.test.mjs`

**Interfaces:**
- Produces:
  - `expiredHolds(before: Date): Promise<Booking[]>`: online bookings still `pending` whose `holdExpiresAt < before`.
  - `reconcilePayments(now = new Date()): Promise<{ confirmed: number; expired: number; refunded: number; flagged: number }>`. It processes holds more than 30 minutes past expiry:
    - a `captured` payment → `recordPayment()`;
    - only `authorized` → flagged (logged `payment.authorized_not_captured`, left pending for staff);
    - nothing → `endHold(id, "expired")`.
  - Availability never waits for this job: an expired hold stops occupying rooms by time (`occupies()`), so the daily Vercel Cron plus the 10-minute GitHub Actions schedule are enough.
  - The cron route gets a third `try/catch` (after notifications and retention) that runs `reconcilePayments()` only when `razorpayConfigured()`, sets the shared `failed` flag on error (logged `cron.payments_failed`), and returns `{ notifications, retention, payments }`. `payments` is `{ configured: false }` when Razorpay is not configured.
- Notification bodies:
  - `event` is `reservation.requested` | `reservation.confirmed` | `reservation.refunded`, chosen by `job.kind`.
  - Confirmed and refunded bodies add `payment: { paidPaise, refundedPaise, payAtHotelPaise, paymentId }`.
  - Confirmed: `instructions.guest = "Send the booking confirmation with dates, room, amount paid and amount due at the hotel."`.
  - Requested keeps today's text.
- Test mocks: the cron route now imports `@/lib/razorpay` and `@/lib/payments-reconcile`, so the existing test `"scheduled notification retry requires a strong cron secret"` (`tests/reservation.test.mjs:1616`, route load at `:1626`) adds `"@/lib/razorpay": { razorpayConfigured: () => false }` and `"@/lib/payments-reconcile": { reconcilePayments: async () => ({ confirmed: 0, expired: 0, refunded: 0, flagged: 0 }) }` to its mocks. `notifications.ts` gains no import, so its load sites (`:514`, `:567`, `:840`, `:863`, `:961`, `:1621`, `:2770`) keep their mocks. `payments-reconcile.ts` tests mock `@/lib/db` and `@/lib/razorpay`.

- [ ] **Step 1: Write the failing tests:**
  - `"reconciliation confirms captured payments it missed, flags authorized ones and expires the rest"`.
  - `"confirmed and refunded notifications carry the payment amounts; requested ones are unchanged"`.
  - `"the cron route skips payments while Razorpay is not configured"`: `payments` is `{ configured: false }` and `reconcilePayments` is never called.
- [ ] **Step 2: Update** the cron test's mocks as above.
- [ ] **Step 3: Run** the tests. Expected: FAIL (the new ones only).
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run** `npm test`. Expected: PASS.

---

## Phase 4: Guest flow

### Task 11: Instant booking on `/book` (3.25 days)

**Files:**
- Modify: `src/app/book/page.tsx` (712-line client component; loads `/api/rooms` and `/api/banquet` at `:186`, posts `/api/book` at `:248`)
- Create: `src/components/booking/RoomResults.tsx`
- Create: `src/components/booking/PayStep.tsx`
- Create: `src/components/booking/useRazorpayCheckout.ts`
- Modify: `src/components/RequestReceipt.tsx` (a confirmed variant; the hard-coded "RESERVATION REQUEST" and "Status: Pending hotel confirmation" copy at `:~60` and the "No payment has been taken" lines at `:62` and `:91` apply to the request variant only)
- Modify: `src/app/globals.css` (page and section blocks)
- Modify: `src/app/book/layout.tsx` (its static description becomes "Book a room online or send a request for an event or meal.")
- Create: `e2e/book-instant.spec.ts`
- Create: `e2e/razorpay-stub.mjs`
- Modify: `e2e/env.ts`, `playwright.config.ts`

**Interfaces:**
- Consumes: `/api/availability`, `/api/checkout`, `/api/checkout/verify`.
- Produces:
  - `useRazorpayCheckout(): { open(o: { keyId; orderId; amountPaise; name; prefill; timeoutSeconds }): Promise<{ razorpay_order_id; razorpay_payment_id; razorpay_signature } | { dismissed: true } | { failed: string }> }`. It loads `https://checkout.razorpay.com/v1/checkout.js` once.
- Flow for room stays:
  1. Dates, guests and rooms → "Check availability".
  2. A result card for each room type: total price including taxes, pay now / pay at hotel, "Only N left", and the reason when it isn't bookable.
  3. Choose → contact details (email required for online payment) and special requests.
  4. "Pay ₹X securely" → Checkout.
  5. On success, verify, then show the confirmed receipt. "Processing" shows "We're confirming your payment; this page will update" and polls verify every 5 seconds for up to 2 minutes.
  6. On dismiss, a "Pay now" button reopens the same order, with a countdown to `holdExpiresAt`. At expiry: "Your hold has ended. Please check availability again."
  7. `soldOut` or `requestOnly` answers go back to the results with a message.
- Rooms that aren't bookable, and events and dining, keep the current request form (email optional, as today).
- E2E set-up:
  - The seeded E2E DB (copied from `data/db.json` by `e2e/global-setup.ts`, unchanged) keeps `onlineBooking` off and every room at `inventory` 0, so `e2e/book.spec.ts` and every other existing spec run unchanged.
  - `e2e/env.ts` gains `E2E_RAZORPAY = { port: 3199, keyId: "rzp_test_e2e", keySecret: "<32+ chars>", webhookSecret: "<32+ chars>" }`.
  - `playwright.config.ts`: `webServer` becomes an array (Playwright 1.65 accepts one). Entry 1 is today's Next server, whose `env` gains `RAZORPAY_API_BASE: "http://localhost:3199"`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` from `E2E_RAZORPAY`. Entry 2 is `{ command: "node e2e/razorpay-stub.mjs", url: "http://localhost:3199/health", reuseExistingServer: false, env: { RAZORPAY_STUB_PORT, RAZORPAY_WEBHOOK_SECRET, E2E_BASE_URL: "http://localhost:3100" } }`. The stub is plain JavaScript because `webServer` runs it with `node`, outside Playwright's TypeScript loader. `globalSetup` stays as it is.
  - `e2e/razorpay-stub.mjs` is an HTTP server that implements `/v1/orders`, `/v1/orders/{id}/payments` and `/v1/payments/{id}/refund` in memory. Each order's payment id is derived from the order id (`"pay_" + orderId.slice(6)`) and its status is `captured` unless the test set another mode. `POST /__control` (called from the test through Playwright's `request`, never from the page, whose CSP does not allow localhost:3199) sets `{ failNextOrder?, paymentStatus?: "captured" | "authorized" }` and reports the orders it has seen; `POST /__webhook` signs a Razorpay event with the webhook secret and posts it to `E2E_BASE_URL + "/api/payments/webhook"`.
  - `page.route("https://checkout.razorpay.com/v1/checkout.js")` serves a stub `window.Razorpay` that derives the payment id the same way, signs `order|payment` with the E2E key secret through `crypto.subtle`, then calls `handler`, or `modal.ondismiss` when the test asks for a dismissal.
  - `e2e/book-instant.spec.ts`, in `test.beforeAll`: sign in with a new page (`signIn()` from `e2e/helpers.ts`), read `GET /api/settings` and `GET /api/rooms`, remember the first visible room's `inventory`, `maxGuests`, `baseRate`, `weekendRate` and the `onlineBooking` value, then `PATCH /api/settings { onlineBooking: true }` and `PATCH /api/rooms { id, inventory: 1, maxGuests: 2, baseRate: 4500, weekendRate: 0 }`. `test.afterAll` PATCHes the remembered values back. Playwright runs one worker, so no other spec sees the switch on. Each test uses its own dates (`hotelDate(90)`, `hotelDate(120)`, …), except the sold-out test, which reuses the first test's dates.

- [ ] **Step 1: Write the failing E2E tests** in `e2e/book-instant.spec.ts`:
  - `"a guest books and pays for a room and gets a confirmed receipt"`: the receipt shows "Confirmed", the amount paid and the reference. `/track` with that reference and email shows "Confirmed".
  - `"closing the payment window keeps the hold; Pay now reopens the same order"`: `/__control` reports a single order.
  - `"a sold-out room cannot be paid for"`: the inventory-1 room is taken by the first test's booking on the same dates, so its card shows "Sold out for these dates".
  - `"events and dining still send a request with no payment"`: with the switch on, a banquet request from `/book` gets the pending request receipt with "No payment has been taken".
- [ ] **Step 2: Run** `npm run test:e2e`. Expected: the new tests FAIL; every existing spec passes.
- [ ] **Step 3: Implement** the components, the flow, the stub and the config.
- [ ] **Step 4: Run** `npm run test:e2e`. Expected: PASS (all specs).

### Task 12: Payment state on `/track` and the receipt (1 day)

**Files:**
- Modify: `src/app/api/track/route.ts` (response at `:30-38`; no new import)
- Modify: `src/components/TrackRequest.tsx` (`STATUS` map `:15`)
- Modify: `src/components/RequestReceipt.tsx`
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- `/api/track` adds `payment: null | { status: Booking["paymentStatus"]; paidPaise; refundedPaise; payAtHotelPaise; totalPaise }` for `source: "online"` bookings, `null` otherwise. It is still never contact details, and never `paymentId` or `orderId`.
- Unpaid holds never reach this route's answer: `getBookingByIdAndEmail()` leaves them out (Task 4), so they get today's 404 "We could not find a request with that reference and email…". The existing track tests (`:1699`, `:2099`) only assert absent keys and stay valid.
- `TrackRequest` branches on `payment`: a paid booking reads "Confirmed · Paid ₹X · ₹Y at the hotel" and, once refunded, adds "Refunded ₹Z". Requests keep today's `STATUS` wording.

- [ ] **Step 1: Write the failing test** `"tracking shows payment totals for online bookings and nothing for requests"`. It asserts the JSON keys exactly, with no `paymentId` or `orderId`; a website request has `payment: null`.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** the route and both components.
- [ ] **Step 4: Run** `npm test` and `npm run test:e2e`. Expected: PASS.

---

## Phase 5: Admin

### Task 13: Rates & availability section (2.5 days)

**Files:**
- Create: `src/components/admin/AvailabilityView.tsx`
- Create: `src/app/api/occupancy/route.ts`
- Modify: `src/components/admin/Sidebar.tsx` (`Section` union `:8-23`, `NAV` `:24`)
- Modify: `src/app/admin/page.tsx` (`NEEDS` `:63`, section render)
- Modify: `src/app/admin/admin.css`
- Modify: `src/lib/i18n.ts`
- Test: `tests/reservation.test.mjs`, `e2e/staff-tools.spec.ts`

**Interfaces:**
- Produces: `GET /api/occupancy?month=YYYY-MM`, admin only (`adminActor()`), answering `{ month, rooms: { roomId; name; nights: { night; inventory; blocked; used; free; rate }[] }[] }`, built from `getOccupancy()`, `freeByNight()` and `rateForNight()`. Its test loads it with mocks `next/server`, `@/lib/admin-route` (real, as `adminRoute()` builds it), `@/lib/db` (fake), `@/lib/inventory` (real).
- Sidebar: `"availability"` joins the `Section` union and the `NAV` group `admin.group.website` after `rooms`, with the existing `calendar` icon; `admin.nav.availability` ("Rates & availability") in en and hi. `SECTIONS` (`:55`) follows from `NAV`, so `readHash()` accepts it. `NEEDS.availability = ["rooms"]`.
- The view:
  - One row per room type and one column per night.
  - Each cell shows `free/inventory` and the rate. Overbooked cells (`free < 0`) are red; sold out (`free` 0) is amber.
  - Clicking a cell opens a drawer to add a block or a rate override for a range (POST to the Task 2 routes).
  - Existing blocks and overrides for the month are listed with delete.

- [ ] **Step 1: Write the failing test** `"occupancy is admin-only and reports inventory, blocks, bookings and rates per night"`. Use a fixture with one block, one confirmed booking, one active hold and one override, and assert the exact `nights` array for 3 nights.
- [ ] **Step 2: Write the failing E2E test** `"staff block a room for a night and the availability grid shows it"`.
- [ ] **Step 3: Run** both. Expected: FAIL.
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run** `npm test` and `npm run test:e2e`. Expected: PASS.

### Task 14: Payments in requests, cancel and refund (2 days)

**Files:**
- Create: `src/app/api/bookings/refund/route.ts`
- Modify: `src/components/admin/RequestTable.tsx` (`RequestRow` `:25`, payment chip and detail)
- Modify: `src/app/admin/page.tsx` (`bookingRow()` `:80`)
- Create: `src/components/admin/RefundDialog.tsx`
- Modify: `src/components/admin/status.tsx` (payment tones)
- Modify: `src/lib/admin-route.ts` (`ChangeDetails` `:24`)
- Modify: `src/components/admin/format.ts` (`describeChange()` `:132`)
- Modify: `src/app/api/bookings/export/route.ts` (`COLUMNS` `:30-43`)
- Modify: `src/lib/i18n.ts`
- Test: `tests/payments.test.mjs`, `tests/reservation.test.mjs`

**Interfaces:**
- `RequestRow` gains `payment?: { status: Booking["paymentStatus"]; totalPaise: number; paidPaise: number; refundedPaise: number; payAtHotelPaise: number; paymentId: string }`, filled by `bookingRow()` for `source: "online"` bookings. The refund dialog takes the row's `id` and these amounts.
- Produces: `POST /api/bookings/refund`, admin only, with body `{ id: string; amountPaise: number; cancel: boolean }`.
  - `amountPaise` must be between 0 and `amountPaidPaise − amountRefundedPaise`; anything else gives 400.
  - It calls `createRefund(paymentId, amountPaise, { bookingId })` when the amount is above 0, then `recordRefund({ status: "pending" })`.
  - With `cancel`, it sets `bookingStatus: "cancelled"` through `updateBooking()` (rooms are freed at once).
  - It answers `{ item }` and records `recordChange(actor, "refund", "bookings", id, { reference: shortReference(id), amountPaise })`.
  - A Razorpay failure gives 502 with Razorpay's error code, and nothing changes.
- `ChangeDetails` (`admin-route.ts`) gains `amountPaise?: number`. `describeChange()` lives in `src/components/admin/format.ts` and declares its own inline details type (`:134`): add `amountPaise?: number` there too and show it in rupees (`formatINR` from `@/lib/pricing` is not importable there, because `format.ts` must stay import-free for its tests at `:2076`; use `Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" })` inline).
- `status.tsx` `TONES`: `paid: "agreed"`, `refunded` and `partially-refunded: "finished"`, `failed` and `expired: "stopped"` (`pending` already maps to `waiting`). Labels `admin.status.paid`, `admin.status.refunded`, `admin.status.partially-refunded`, `admin.status.failed`, `admin.status.expired` in en and hi.
- Activity log: `admin.action.refund` ("Refunded") in en and hi.
- CSV export: new columns "Payment" (`paymentStatus` for online bookings, else ""), "Paid (₹)", "Refunded (₹)" in rupees with two decimals; "Added by" becomes `source === "staff" ? "Staff" : source === "online" ? "Online booking" : "Website"`. Add the new columns after the existing ones: the CSV tests (`:2548`, `:2919`) only match the header prefix `Reference,Received,Name,Phone,Email,` and the start of a row, so they stay valid.
- The dialog pre-fills `suggestedRefundPaise()` and shows the rule applied, plus the paid and refunded totals.

- [ ] **Step 1: Write the failing tests:**
  - `"staff refund up to what was paid and not yet refunded; cancelling frees the rooms"`.
  - `"a refund larger than the remaining amount is refused"`.
  - `"a Razorpay refund error changes nothing"`.
  - `"CSV export includes payment status and amounts in rupees"`: an online booking with `amountPaidPaise: 1234550` has "12345.50" under "Paid (₹)" and "Online booking" under "Added by".
  - `"the activity log shows a refund amount in rupees"`: `format.describeChange(t, JSON.stringify({ reference: "ABCD1234", amountPaise: 250000 }))` contains "ABCD1234" and "2,500".
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the route, the dialog, the table chip and the detail block ("Paid ₹X · Payment id … · Refunds …").
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task 15: Overbooking guard for staff (1.25 days)

**Files:**
- Modify: `src/app/api/bookings/route.ts` (`STAFF_BOOKING_FIELDS` `:57`, POST, PATCH)
- Modify: `src/lib/validation.ts` (`BOOKING_UPDATE_SCHEMA` `:177`)
- Modify: `src/components/admin/api.ts` (`adminRequest()` `:17-41`)
- Modify: `src/components/admin/BookingForm.tsx`
- Modify: `src/app/admin/page.tsx` (`changeStatus` `:315`)
- Modify: `src/lib/admin-route.ts` (`ChangeDetails`), `src/components/admin/format.ts` (`describeChange()`)
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- Input: POST adds `"allowOverbook"` to the `STAFF_BOOKING_FIELDS` allow-list (a boolean; anything else is 400). PATCH adds `allowOverbook: { type: "boolean", default: false }` to `BOOKING_UPDATE_SCHEMA`. Both routes take `allowOverbook` out before saving, so `updateBooking()` still receives `{ bookingStatus }` only and `addBooking()`'s options stay `{ status, source, notify }`.
- The check: a staff POST with `status: "confirmed"`, or a PATCH to `bookingStatus: "confirmed"` or `"checked-in"`, on a room stay whose room has `inventory > 0`, runs `freeByNight(…, ignoreBookingId)` over `getOccupancy()`. PATCH first loads the booking with `getBooking(id)` (404 when missing) and skips the check for events and dining (`roomsRequested === 0`) and for a booking that already occupies its rooms. Rooms with `inventory` 0 are never checked, as today.
- When short, the answer is 409 `{ error, overbooked: true, shortNights: string[] }` (built with `json()`, not `serverError()`).
- Sent again with `allowOverbook: true`, it saves and records `recordChange(actor, "status" | "create", "bookings", id, { reference, status, overbooked: true })`. `ChangeDetails` gains `overbooked?: boolean`; `describeChange()`'s inline type gains it too and adds `t("admin.overbooked")` ("overbooked" in en, and hi).
- The staff path is advisory: check-then-write without a lock, so it can race a guest's hold. Staff can always override; only guest holds are atomic.
- `adminRequest()`: on a non-2xx answer with an `error` message it throws `new AdminResponseError(message, res.status, data)` (exported class, `extends Error`, `readonly status: number`, `readonly data: Record<string, unknown>`) instead of a plain `Error`. `errorText()` keeps working because it is still an `Error`. `changeStatus` and `BookingForm` catch `AdminResponseError` with `data.overbooked === true`, show a confirm dialog ("These nights are already full: … Confirm anyway?") listing `data.shortNights`, and resend with `allowOverbook: true`.
- Test mocks and existing tests: the bookings route imports `freeByNight` from `@/lib/inventory` (already in `adminRoute()` since Task 3) and `getBooking`/`getOccupancy` from `@/lib/db`. The test `"booking and enquiry updates only change a valid status"` (`tests/reservation.test.mjs:266`) adds `getBooking: async id => ({ id, roomType: "Banquet hall", roomsRequested: 0, checkin: future, checkout: "", bookingStatus: "pending" })` to its fake db (an event, so no occupancy check); its `deepEqual(changes, [{ bookingStatus: "confirmed" }])` stays as it is. The staff-add test at `:1870` uses a room without `inventory`, so it needs no change.

- [ ] **Step 1: Write the failing test** `"staff confirming beyond inventory get a 409 they can override, and the override is logged"`: a room with `inventory: 1` and a confirmed booking on the same nights; PATCH to `confirmed` gives 409 with `overbooked: true` and the short nights; the same PATCH with `allowOverbook: true` gives 200, `updateBooking` receives `{ bookingStatus: "confirmed" }`, and the audit summary has `overbooked: true`. A staff POST behaves the same; `allowOverbook: "yes"` gives 400.
- [ ] **Step 2: Update** the test at `:266` as above.
- [ ] **Step 3: Run** the tests. Expected: FAIL (the new one only).
- [ ] **Step 4: Implement** the server check, `AdminResponseError` and the confirm dialog in the admin.
- [ ] **Step 5: Run** `npm test`. Expected: PASS.

### Task 16: Setup status and revenue analytics (1 day)

**Files:**
- Modify: `src/components/admin/SetupView.tsx` (props `:44-56`)
- Modify: `src/app/admin/page.tsx` (passes `razorpay` to SetupView)
- Modify: `src/components/admin/Analytics.tsx` (header comment `:9`)
- Modify: `src/components/admin/format.ts`
- Modify: `src/lib/i18n.ts` (`admin.intro.analytics` en `:188`, hi `:648`)
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- SetupView gains a prop `razorpay: { configured: boolean; mode: "test" | "live" | null } | null`, the value `admin/page.tsx` keeps from `GET /api/settings` (Task 5). It shows "Razorpay: test mode / live mode / not configured", the webhook URL to paste into the Dashboard (`window.location.origin + "/api/payments/webhook"`) and the event list from Global Constraints.
- Analytics adds amounts paid, refunded and net per month (online bookings only), labelled "last 6 months" because the dashboard loads 180 days of requests (`admin/page.tsx:46-53`). It replaces the "no revenue" comment and the en and hi `admin.intro.analytics` text.

- [ ] **Step 1: Write the failing test** `"monthly payment totals count paid and refunded amounts once per booking"`, against a pure helper `paymentTotalsByMonth(bookings: Booking[]): { month: string; paidPaise: number; refundedPaise: number }[]` exported from `src/components/admin/format.ts`. `format.ts` stays import-free (`import type` only), since its tests load it with no mocks (`:2076`).
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

## Phase 6: Policies, copy and docs

### Task 17: Terms, refund policy, copy and documentation (1.5 days)

**Files:**
- Create: `src/app/terms/page.tsx`
- Create: `src/app/cancellation-refund/page.tsx`
- Modify: `src/components/Footer.tsx` (`<Link className="footer-link">` entries, `:~128-136`)
- Modify: `src/app/sitemap.ts` (literal route list)
- Modify: `src/app/privacy/page.tsx` (Razorpay as processor while `onlineBooking` is on, no card data stored)
- Modify: `src/lib/hotel-content.ts` (`GUEST_FAQS` `:177` becomes `guestFaqs(settings)`)
- Modify: `src/components/GuestClarity.tsx` and `src/app/page.tsx` (`:60`)
- Modify: `src/app/rooms/[slug]/page.tsx` (`:294` copy, `ALLOCATION_STEPS`)
- Modify: `src/app/guest-information/page.tsx` (`:4`, `:63`)
- Modify: `src/app/book/page.tsx` (`:646`, "No payment is taken on this website")
- Modify: `src/lib/i18n.ts` (`admin.setting.depositsHint` `:436`, "The website never takes payments", and its hi line)
- Modify: `CLAUDE.md` ("Reservations are requests" and the payment rule)
- Modify: `README.md`
- Modify: `.env.example`
- Test: `tests/reservation.test.mjs`, `e2e/pages.spec.ts`

**Interfaces:**
- Both pages are server components with `revalidate = 300` and a `description`. They read `getSettings()`, and the refund rules are rendered from `settings.refundRules`.
- Terms covers: booking, the payment-now/payment-at-hotel split, the hold, the price including GST, check-in identification, service delivery (the stay is provided on the booked dates), governing law (India), and contact.
- Wording rule: "No payment is taken" only where the request flow applies. Every page tells the truth for both flows while the switch is off or on, because the copy depends on `settings.onlineBooking`:
  - `GuestClarity({ onlineBooking }: { onlineBooking: boolean })`; `src/app/page.tsx` already loads `settings` and passes `settings.onlineBooking`.
  - `guestFaqs(settings: Pick<HotelSettings, "onlineBooking">)` replaces the static `GUEST_FAQS`; the payment answer ("No payment is collected on this website…", `:186`) has an online-booking version. `guest-information/page.tsx` calls it with its settings.
  - `privacy/page.tsx` lists "Razorpay (payment processing)" after `settings.providers` while `onlineBooking` is on, unless a provider already names Razorpay. `DEFAULT_SETTINGS.providers` does not change.
  - `rooms/[slug]/page.tsx` works out `onlineBookable()` on the full room before `publicRooms()` (Task 1) and shows "Book online" copy only for a bookable room.
  - `DEFAULT_SETTINGS.deposits` and `cancellation` stay as they are; staff change them in Settings when the switch goes on (Task 20 runbook).

- [ ] **Step 1: Write the failing test** `"refund policy page lists the configured rules"`. The page module is rendered with mocked settings, and the rule percentages appear in order.
- [ ] **Step 2: Write the failing test** `"guest FAQs and the home page only promise no payment while online booking is off"`: `hotelContent.guestFaqs({ onlineBooking: false })` contains "No payment is collected on this website" and `guestFaqs({ onlineBooking: true })` does not.
- [ ] **Step 3: Write the failing E2E test** `"terms and cancellation pages are reachable from the footer"` in `e2e/pages.spec.ts` (it already loops over `["/privacy", "/guest-information"]` with `skipWelcome()`).
- [ ] **Step 4: Run** all three. Expected: FAIL.
- [ ] **Step 5: Implement** the pages and copy, and rewrite the CLAUDE.md sections (online bookings, holds, payments, webhook, refunds, master switch, public room projection, hidden unpaid holds).
- [ ] **Step 6: Run** the full verification list. Expected: PASS.

---

## Phase 7: Hardening and launch

### Task 18: End-to-end coverage of failure paths (2 days)

**Files:**
- Modify: `e2e/book-instant.spec.ts`
- Modify: `e2e/razorpay-stub.mjs` (stub controls through `POST /__control` and `POST /__webhook`: fail the next order, mark payments authorized only, deliver a webhook)

- [ ] **Step 1: Write the E2E tests** (inside the same `describe`, so Task 11's `beforeAll`/`afterAll` switch online booking on and back off):
  - `"the order cannot be created: the guest sees an error and the room is free again"`.
  - `"payment is authorized but not captured: the guest sees processing, not confirmed"`.
  - `"the webhook confirms a booking whose browser never returned"`: close the page after payment, deliver the webhook from the stub, and `/track` shows "Confirmed".
  - `"admin refunds half and cancels; /track shows the refund"`.
- [ ] **Step 2: Run** `npm run test:e2e`. Expected: PASS after any fixes, each fix with a unit test in the owning task's test file.

### Task 19: Postgres concurrency test on a real database (1.5 days)

**Files:**
- Create: `tests/postgres.integration.mjs` (not matched by `tests/*.test.mjs`, so `npm test` skips it)
- Modify: `package.json` (`"test:pg": "node --test tests/postgres.integration.mjs"`)

- [ ] **Step 1: Write the tests.** They run only when `TEST_DATABASE_URL` is set (a throwaway Neon branch) and call `initDB()` and `prepareStorage()` first (`initDB()` creates only the base tables; `prepareStorage()` adds the booking columns, `payment_refunds`, `payment_webhook_events`, `room_blocks` and `rate_overrides`). Load `db.ts` and `db-schema.ts` with `load()` and real modules for `"@neondatabase/serverless"`, `fs`, `path`, `./config`, `./hotel-content`, `./validation` and `./inventory`.
  - `"20 simultaneous holds for the last 3 rooms: exactly 3 succeed"`.
  - `"a late payment for a room that has gone is not confirmed"`.
  - `"recordPayment twice in parallel confirms once and queues one notification"`.
- [ ] **Step 2: Run** `TEST_DATABASE_URL=… npm run test:pg`. Expected: PASS. Record the result in the PR description.

### Task 20: Go-live runbook (0.75 day)

**Files:**
- Create: `docs/razorpay-go-live.md`

- [ ] **Step 1: Write the runbook:**
  1. Developer access on the hotel's Razorpay account.
  2. Test keys go into Vercel Preview.
  3. Webhook URL, secret and the five events.
  4. Auto-capture on.
  5. Test-mode bookings on Preview: success, dismiss, failure, refund, late webhook. Include a UPI collect, a netbanking payment (opens a bank window: checks `Cross-Origin-Opener-Policy: same-origin-allow-popups`) and Google Pay on an Android phone (checks the `Permissions-Policy` `payment` change).
  6. Domain submitted for Razorpay's website review (Terms, Refund, Privacy, Contact pages live).
  7. Live keys go into Production.
  8. Rooms get inventory and rates.
  9. GST and refund rules confirmed; the deposits and cancellation texts in Settings updated for online payment.
  10. Switch `onlineBooking` on.
  11. One real ₹1 test booking, refunded.
  12. Rollback: switch off. Requests keep working, and paid bookings and refunds still work from the admin.
- [ ] **Step 2: Run** the full verification list and `npm run test:e2e` one last time. Expected: PASS.

---

## Plan self-check

- **Spec coverage:** decisions 1–2 (scope, switch): Tasks 3, 5, 6, 11; 3 (inventory, blocks): Tasks 1, 2; 4 (occupancy): Tasks 3, 4; 5 (rates): Tasks 2, 3; 6 (price, GST): Task 5; 7 (deposit): Task 5; 8 (hold): Tasks 4, 8; 9 (confirmation): Tasks 8, 9; 10 (late payments): Task 9; 11 (capture): Tasks 8, 10; 12 (cancel, refunds): Tasks 5, 14; 13 (overbooking): Task 15; 14 (notifications): Tasks 8, 10; 15 (storage): Tasks 4, 19; 16 (Razorpay API): Task 7; 17 (reconciliation): Task 10; 18 (webhook duplicates): Task 9; 19 (guest pages): Tasks 11, 12, 17; 20 (admin): Tasks 1, 13, 14, 16.
- **Names used across tasks:** `publicRoom`/`publicRooms`/`PublicRoom` (1, 17), `RoomBlock`/`RateOverride` with `from`/`to` (2, 3, 4, 13), `rangeError` and `Collection.refine`/`revalidate`/`publicView` (1, 2), `isUnpaidHold`/`occupies`/`bookingMatchesRoom`/`freeByNight`/`availableUnits`/`rateForNight`/`onlineBookable` (3, 4, 6, 8, 13, 15, 17), `SoldOutError`/`PaidBookingError` (4, 8), `PriceQuote`/`quoteStay`/`suggestedRefundPaise`/`formatINR` (5, 6, 8, 11, 14), `razorpayConfigured`/`razorpayMode` (5, 6, 7, 10, 16), `recordPayment`/`recordRefund`/`endHold` (8, 9, 10, 14), `AdminResponseError` (15), `paymentTotalsByMonth` (16).
- **Estimates:** 0 + 1.25 + 1.75 + 1.5 + 3 + 2.25 + 1.25 + 1.5 + 2 + 1.5 + 1.5 + 3.25 + 1 + 2.5 + 2 + 1.25 + 1 + 1.5 + 2 + 1.5 + 0.75 = 34.25 days.
