# Instant Room Booking with Razorpay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests book room stays on the website, pay through Razorpay, and are confirmed instantly; the website's own room counts are the only inventory.

**Architecture:**
- Pure engines: `src/lib/inventory.ts` (free units, nightly rates) and `src/lib/pricing.ts` (quote in paise, GST slabs,
  deposit, refund suggestion). Both are used by the public API, the admin and the storage layer.
- `db.ts` gains atomic holds (Postgres advisory lock plus guarded insert; JSON single write), `recordPayment()` and
  refunds.
- `src/lib/razorpay.ts` wraps the REST API with `fetch` and checks signatures.
- New routes: `/api/availability`, `/api/checkout`, `/api/checkout/verify`, `/api/payments/webhook`,
  `/api/bookings/refund`, plus admin collections for blocks and rate overrides.
- Everything is behind the `onlineBooking` setting; with it off, the site behaves exactly as today.

**Tech Stack:** Next.js 16.4 app router, React 19.3, TypeScript, plain CSS, Neon Postgres (`@neondatabase/serverless` HTTP driver), Razorpay Orders/Payments/Refunds REST API and Checkout.js, node:test with the transpile-and-mock loader, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-28-razorpay-instant-booking-design.md`

**Estimate:** 33 working days (range 27–37), about 6–8 weeks for one developer. Per-task estimates are in each heading.

## Global Constraints

- **Base:** start only after the uncommitted launch-review work on `fix/launch-review-followups` (settings, activity log, `readJsonObject`, `resolveStay`, Deleted, and more) is committed and merged into this branch (Task 0). Every file path and helper below assumes that code.
- **Money:**
  - Server-side money is integer **paise**, in every field ending `Paise` and in `PriceQuote`.
  - `baseRate`, `weekendRate`, `RateOverride.rate` and `TaxSlab.upTo` are whole **rupees**, because staff type them.
  - Display goes through `formatINR(paise)` only.
- **Trust:** the server never trusts an amount, rate, discount or availability sent by the browser. It works the price out again from stored data.
- **Scope:** instant payment is for room stays only; events, banquet and dining keep the request flow and its "no payment" wording.
- **Master switch:** with `settings.onlineBooking === false`, or Razorpay not configured, every page and route behaves as it does today (existing tests stay green unchanged).
- **Payment state:** `paymentStatus` values are exactly `"pending" | "paid" | "failed" | "expired" | "refunded" | "partially-refunded"`. Online bookings carry `source: "online"`.
- **Hold:** default 15 minutes (`settings.holdMinutes`, 10–30). Razorpay Checkout `timeout` = `(holdMinutes − 3) × 60` seconds.
- **Webhook events handled:** `order.paid`, `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`. Anything else gets a 200 and is ignored.
- **Environment:**
  - `RAZORPAY_KEY_ID` must start `rzp_test_` or `rzp_live_`.
  - `RAZORPAY_KEY_SECRET` is required.
  - `RAZORPAY_WEBHOOK_SECRET` must be at least 16 characters.
  - `RAZORPAY_API_BASE` is for tests only; the build fails when `VERCEL_ENV=production` and it is set to anything other than `https://api.razorpay.com`.
- **CSP additions (and nothing else):**
  - `script-src https://checkout.razorpay.com`
  - `frame-src https://api.razorpay.com https://checkout.razorpay.com`
  - `connect-src https://api.razorpay.com https://lumberjack.razorpay.com`
  - `img-src https://cdn.razorpay.com`
- **Logging:** never log guest details, card or UPI details or signatures. Payment logs carry the booking reference and Razorpay ids only.
- **Admin strings:** every admin string goes in `src/lib/i18n.ts`, in en and hi.
- **Admin handlers:** every admin handler uses the helpers in `src/lib/admin-route.ts` (`adminActor()`, `recordChange()`).
- **Test mocks:**
  - New test files import `load()` from `tests/load.mjs` (Task 3).
  - A new import in a tested route must be added to that route's mocks.
- **Verification before a task is done:** `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`. Also run `npm run test:e2e` when `/book`, `/track`, the admin or public pages change.
- **Commits:** none unless the user asks (project convention). Suggest one commit per phase.

## Review Focus

- **Two guests pay for the last room at the same moment:** exactly one hold succeeds; the other is told the room has just gone before Razorpay opens. Covered by Task 4's JSON test and Task 19's Postgres concurrency test.
- **Payment arrives after the hold expired** (slow UPI approval, webhook hours late): confirm if the room is still free, otherwise refund in full automatically. Never a paid guest without a room, never two guests in one room. Covered by Task 9 tests.
- **Webhooks repeat or arrive out of order** (`payment.captured` then `order.paid`, or the webhook before the browser's verify call): exactly one confirmation, one `confirmed` notification, and `amountPaidPaise` counted once. Covered by Task 9 tests.
- **The guest closes the Razorpay window or a payment fails:** "Pay now" reopens Checkout with the same order until the hold expires. No second booking is created, and an expired hold sends the guest back to search. Covered by Task 11's E2E test.
- **Staff change a rate, block or inventory while a guest is paying:** the guest pays the held quote (stored on the booking). Lowering inventory below confirmed bookings is allowed but the grid shows those nights as overbooked. Covered by Task 8 and Task 13 tests.

---

## Phase 0: Base

### Task 0: Bring the launch-review work into this branch (0.5 day)

**Files:** none new.

- [ ] **Step 1:** Ask the user to commit the uncommitted work on `fix/launch-review-followups` (in the main checkout, `D:\Clinet_Projects\hotel-ganga-imperial`).
- [ ] **Step 2:** In this worktree, run `git merge fix/launch-review-followups`. Expected: fast-forward, no conflicts.
- [ ] **Step 3:** Run `npm ci` and `npm test`. Expected: every test passes (the count goes up from the 64 at base).

---

## Phase 1: Inventory and rates

### Task 1: Room inventory and rate fields (1 day)

**Files:**
- Modify: `src/lib/types.ts` (`Room`)
- Modify: `src/lib/validation.ts` (`ROOM_SCHEMA`)
- Modify: `src/lib/db.ts` (`ROOM_FIELDS`, `ROOM_COLUMNS`, `prepareRooms()`, `roomRow()`)
- Modify: `src/components/admin/collections.tsx` (rooms fields, new "Online booking" group)
- Modify: `src/lib/i18n.ts`
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- Produces: `Room.inventory?: number` (0–200, default 0), `Room.maxGuests?: number` (1–10, default 2), `Room.baseRate?: number` (rupees, 0–1,000,000, default 0), `Room.weekendRate?: number` (rupees, same range, 0 = same as base).
- Postgres columns: `inventory INT DEFAULT 0`, `max_guests INT DEFAULT 2`, `base_rate INT DEFAULT 0`, `weekend_rate INT DEFAULT 0`, added with `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS` in `prepareRooms()`.

- [ ] **Step 1: Write the failing test** `"rooms store inventory, guest limit and rates; invalid values are rejected"`.
  - Through `adminRoute("rooms", …)`, a POST with `inventory: 8, maxGuests: 3, baseRate: 4500, weekendRate: 5200` stores exactly those values.
  - `inventory: -1`, `maxGuests: 0`, `baseRate: 4500.5` and `weekendRate: "5200"` each give 400.
  - A room without the fields reads back as `inventory: 0, maxGuests: 2, baseRate: 0, weekendRate: 0`.
- [ ] **Step 2: Run** `node --test --test-name-pattern="rooms store inventory" tests/reservation.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the four `int` rules in `ROOM_SCHEMA` and the storage mapping for both backends.
- [ ] **Step 4: Add** an "Online booking" field group to the rooms editor (labels `admin.room.inventory`, `admin.room.maxGuests`, `admin.room.baseRate`, `admin.room.weekendRate`, with hints in en and hi).
- [ ] **Step 5: Run** `npm test`. Expected: PASS.

### Task 2: Room blocks and rate overrides (1.5 days)

**Files:**
- Modify: `src/lib/types.ts`
- Modify: `src/lib/db.ts` (two new `CollectionDef`s)
- Modify: `src/lib/validation.ts`
- Create: `src/app/api/room-blocks/route.ts`
- Create: `src/app/api/rate-overrides/route.ts`
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- Produces:
  - `RoomBlock { id; roomId; from; to; units: number; note: string; createdAt }`, where `to` is exclusive and `from < to`.
  - `RateOverride { id; roomId; from; to; rate: number; note: string; createdAt }`.
  - `DB.roomBlocks?: RoomBlock[]` and `DB.rateOverrides?: RateOverride[]`.
  - Postgres tables `room_blocks` and `rate_overrides`, created by `CollectionDef.migrations`.
  - `getRoomBlocks()`, `addRoomBlock()`, `updateRoomBlock()`, `deleteRoomBlock()`, and the same four for `RateOverride`, from `collection()`.
  - `ROOM_BLOCK_SCHEMA`: `roomId` string ≤80 required; `from`/`to` date; `units` int 1–200; `note` ≤200.
  - `RATE_OVERRIDE_SCHEMA`: the same, but `rate` int 1–1,000,000 instead of `units`.
- Both routes are one-liners over `adminCollectionRoute()`, admin-only (no public GET), with no revalidation of public pages.

- [ ] **Step 1: Write the failing test** `"blocks and rate overrides are admin-only, validated and stored with declared fields only"`.
  - Unauthenticated GET or POST gives 401.
  - A valid block gives 201 with `{ item }`.
  - `from >= to` gives 400 with "to must be after from".
  - `units: 0` gives 400.
  - An unknown field gives 400.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement.** The `from < to` check lives in a new optional `Schema`-level `check(data): string` hook in `parseInput` (`validation.ts`), used by both schemas.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task 3: Inventory and rate engine (1.5 days)

**Files:**
- Create: `src/lib/inventory.ts`
- Create: `tests/load.mjs`. Move `load()` and `silentLog` here from `tests/reservation.test.mjs`, which then imports them.
- Test: `tests/inventory.test.mjs`

**Interfaces:**
- Produces (all pure; dates are `YYYY-MM-DD`):
  - `stayNights(checkin: string, checkout: string): string[]`: each night from checkin up to (not including) checkout.
  - `isWeekendNight(night: string): boolean`: Friday or Saturday, computed in UTC from the ISO date.
  - `occupies(b: Booking, now: Date): boolean`: the spec's decision 4.
  - `freeByNight(input: { room: Pick<Room, "id" | "inventory">; blocks: RoomBlock[]; bookings: Booking[]; checkin: string; checkout: string; now: Date; ignoreBookingId?: string }): { night: string; inventory: number; blocked: number; used: number; free: number }[]`. `free` may be negative (overbooked).
  - `availableUnits(input: same as freeByNight): number`: the minimum of `free` across nights, floored at 0.
  - `rateForNight(room: Pick<Room, "id" | "baseRate" | "weekendRate">, overrides: RateOverride[], night: string): number`: rupees. Order: the most recently created matching override, else the weekend rate on weekend nights when above 0, else the base rate.
  - `onlineBookable(room: Room, settings: Pick<HotelSettings, "onlineBooking">, razorpayReady: boolean): boolean`.

- [ ] **Step 1: Write the failing tests** in `tests/inventory.test.mjs`:
  - `"stayNights lists each night and excludes check-out"`: `stayNights("2027-01-30","2027-02-02")` equals `["2027-01-30","2027-01-31","2027-02-01"]`.
  - `"only confirmed, checked-in and unexpired holds occupy rooms"`: a pending request without a hold, a cancelled booking, a booking in Deleted, a checked-out booking and an expired hold occupy nothing. A confirmed booking, a checked-in booking and a hold expiring in 1 minute occupy their rooms.
  - `"free units subtract blocks and bookings on every night; the stay uses the tightest night"`: with inventory 5, a 2-unit block on night 2 and a 3-room confirmed booking on nights 2–3, `free` is `[5, 0, 2]` and `availableUnits` is `0`.
  - `"ignoreBookingId leaves a booking's own rooms out"`.
  - `"rates: latest override, then weekend, then base"`. Base 4500, weekend 5200, overrides created at t1 (6000) and t2 (6500) covering the same night: the overlapped night gives 6500, a Friday 5200, a Tuesday 4500. With `weekendRate` 0, a Friday gives 4500.
  - `"a room is bookable online only with the switch on, Razorpay ready, inventory and a base rate"`.
- [ ] **Step 2: Run** `node --test tests/inventory.test.mjs`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/lib/inventory.ts`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS, including every existing test after the `load()` move.

### Task 4: Atomic holds and availability in storage (2.5 days)

**Files:**
- Modify: `src/lib/types.ts` (`Booking`)
- Modify: `src/lib/db.ts`
- Test: `tests/reservation.test.mjs` (the JSON store through `jsonStore()`, and the Postgres statement shape with a fake `sql`, as in `"Postgres saves the booking and event in the same transaction"`)

**Interfaces:**
- `Booking` gains:
  - `source?: "staff" | "online"`, `holdExpiresAt?: string`, `orderId?: string`
  - `price?: PriceQuote` (from Task 5)
  - `amountTotalPaise?`, `amountDuePaise?`, `amountPaidPaise?`, `amountRefundedPaise?`: numbers
  - `refunds?: Refund[]`, where `Refund { id: string; amountPaise: number; status: "pending" | "processed" | "failed"; createdAt: string }`
  - the widened `paymentStatus`
- New Postgres columns on `bookings`: `hold_expires_at TIMESTAMPTZ`, `order_id TEXT DEFAULT ''`, `price JSONB`, `amount_total_paise BIGINT DEFAULT 0`, `amount_due_paise BIGINT DEFAULT 0`, `amount_paid_paise BIGINT DEFAULT 0`, `amount_refunded_paise BIGINT DEFAULT 0`.
- New table `payment_refunds (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, amount_paise BIGINT NOT NULL, status TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())`.
- All of these go in `prepareBookingExtensions()`.
- Produces:
  - `class SoldOutError extends ConflictError`
  - `holdBooking(b: NewBooking & { price: PriceQuote }, opts: { holdMinutes: number; now?: Date }): Promise<Booking>`: saves a `source: "online"`, `paymentStatus: "pending"`, `bookingStatus: "pending"` booking with no outbox row, or throws `SoldOutError`.
  - `setBookingOrder(id: string, orderId: string): Promise<void>`
  - `endHold(id: string, paymentStatus: "failed" | "expired"): Promise<void>`: only changes a booking whose `paymentStatus` is still `pending`.
  - `getBookingByOrderId(orderId: string): Promise<Booking | null>`
  - `getOccupancy({ roomId, from, to }: { roomId?: string; from: string; to: string }): Promise<{ rooms: Room[]; blocks: RoomBlock[]; bookings: Booking[] }>`: the bookings that overlap `[from, to)`, for the availability API and the admin grid.

**Postgres hold algorithm** (one `sql.transaction([...])`, since the HTTP driver is non-interactive):
1. `SELECT pg_advisory_xact_lock(hashtext('room:' || $roomId))`
2. `INSERT INTO bookings (…) SELECT … WHERE (SELECT MIN(r.inventory - blocked - used) FROM generate_series($checkin::date, $checkout::date - 1, '1 day') AS n(night) …) >= $roomsRequested RETURNING id`
   - Nights are compared as `to_char(night, 'YYYY-MM-DD')` against the TEXT `checkin`/`checkout` columns.
   - `blocked` is the sum of `room_blocks.units` covering the night.
   - `used` is the sum of `rooms_requested` over rows matching `occupies()`, with `hold_expires_at > NOW()`.
3. No returned row means `SoldOutError`.

- [ ] **Step 1: Write the failing tests:**
  - `"JSON: holds succeed until the last room and then report sold out"`: inventory 2, two holds of 1 room succeed and a third throws `SoldOutError`. After the first hold's `holdExpiresAt` passes (inject `now`), a new hold succeeds.
  - `"JSON: a hold saves the quoted price and queues no notification"`.
  - `"Postgres: a hold locks the room and inserts only when every night has room"`: the fake `sql` records one transaction of exactly 2 statements. The first contains `pg_advisory_xact_lock`; the second contains `generate_series` and `>=`, with the stay's values as parameters.
  - `"endHold only ends holds that are still pending"`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** both backends. The JSON backend calls `availableUnits()` from Task 3 inside the same synchronous read-modify-write.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

## Phase 2: Pricing

### Task 5: Payment settings and the price quote (2 days)

**Files:**
- Modify: `src/lib/types.ts` (`HotelSettings`)
- Modify: `src/lib/hotel-content.ts` (`DEFAULT_SETTINGS`, `launchChecklist()`)
- Modify: `src/lib/validation.ts` (`SETTINGS_SCHEMA` and a new `custom` rule type)
- Create: `src/lib/pricing.ts`
- Modify: `src/components/admin/SettingsView.tsx`
- Modify: `src/lib/i18n.ts`
- Test: `tests/pricing.test.mjs` and `tests/reservation.test.mjs` (settings and checklist)

**Interfaces:**
- `HotelSettings` gains:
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
- `validation.ts`: a new `Rule` variant `{ type: "custom"; parse: (value: unknown) => { value: unknown } | { error: string } }`, used for `taxSlabs` and `refundRules`.
- `pricing.ts` produces:
  - `PriceLine { night: string; ratePaise: number; discountPaise: number; taxPercent: number; taxPaise: number; rooms: number }` (amounts per room)
  - `PriceQuote { lines: PriceLine[]; nights: number; rooms: number; subtotalPaise: number; discountPaise: number; taxPaise: number; totalPaise: number; payNowPaise: number; payAtHotelPaise: number; couponCode: string; couponPercent: number; currency: "INR" }`
  - `taxPercentFor(perRoomNightPaise: number, slabs: TaxSlab[]): number`: the first slab where `upTo === 0 || paise <= upTo * 100`.
  - `quoteStay(input: { room: Room; overrides: RateOverride[]; checkin: string; checkout: string; roomsRequested: number; coupon: Coupon | null; settings: Pick<HotelSettings, "paymentMode" | "depositPercent" | "taxSlabs"> }): PriceQuote`
  - `suggestedRefundPaise(b: Pick<Booking, "checkin" | "amountPaidPaise" | "amountRefundedPaise">, rules: RefundRule[], today: string): number`
  - `formatINR(paise: number): string`, e.g. `"₹12,345.50"`, or `"₹12,345"` when the paise part is 0, using the `en-IN` locale.
- Launch checklist: new items `taxRates` (while `onlineBooking && !taxRatesConfirmed`) and `refundRules` (while `onlineBooking && !refundRulesConfirmed`), each linking to `#settings`.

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
  - The checklist includes `taxRates` and `refundRules` only while `onlineBooking` is true.
- [ ] **Step 3: Run** both test files. Expected: FAIL.
- [ ] **Step 4: Implement** `pricing.ts`, the settings fields (stored like today's settings: only changed values), the `custom` rule and the checklist items.
- [ ] **Step 5: Add** a "Payments" group to `SettingsView`. It has the switch, the mode and deposit percent, the hold minutes, a slab editor (rows of up-to and percent), a refund rule editor and the two confirmation ticks. The switch is disabled, with the reason shown, while `razorpayConfigured()` is false (exposed through the settings GET as `razorpay: { configured, mode }`).
- [ ] **Step 6: Run** `npm test`. Expected: PASS.

### Task 6: Public availability API (1.25 days)

**Files:**
- Create: `src/app/api/availability/route.ts`
- Test: `tests/payments.test.mjs`

**Interfaces:**
- Consumes: `getOccupancy()`, `getRooms()`, `getRateOverrides()`, `getSettings()`, `getOffers()`, `resolveStay()`, `resolveCoupon()`, `availableUnits()`, `onlineBookable()`, `quoteStay()`, `razorpayConfigured()` (Task 7; mock it here).
- Produces: `POST /api/availability` with body `{ checkin, checkout, guests, roomsRequested, couponCode? }`.
  - Answers 200 with `{ onlineBooking: boolean; coupon: Coupon | null; couponError?: string; rooms: { roomId; name; slug; bookable: boolean; left: number | null; quote?: PriceQuote; reason?: "sold-out" | "too-many-guests" | "request-only" }[] }`.
  - `left` is the free count only when it is 3 or fewer, otherwise null, so total inventory is never exposed.
  - Hidden rooms are never listed.
  - Rate limit: `allowRequest("availability:" + clientKey(headers), 30)`.
  - Uses `readJsonObject(req, 2000)`.

- [ ] **Step 1: Write the failing test** `"availability lists visible rooms with a full quote, hides inventory above 3 and falls back to request-only"`. With the switch off, every room is `bookable: false, reason: "request-only"` with no quote. With the switch on:
  - a sold-out room has `reason: "sold-out"`;
  - 3 guests in 1 room with `maxGuests` 2 gives `"too-many-guests"`;
  - a room with 2 free has `left: 2`;
  - a room with 9 free has `left: null`;
  - a bookable room's `quote.totalPaise` matches `quoteStay()`.
- [ ] **Step 2: Run** `node --test tests/payments.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the route.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

## Phase 3: Razorpay

### Task 7: Razorpay client, environment and CSP (1.5 days)

**Files:**
- Create: `src/lib/razorpay.ts`
- Modify: `next.config.ts` (CSP and the production guard)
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
  - Signatures use `createHmac("sha256", …)`, are hex, and are compared with `timingSafeEqual` after checking lengths.

- [ ] **Step 1: Write the failing tests:**
  - `"Razorpay is configured only with a test or live key, a secret and a webhook secret of 16+ characters"`.
  - `"checkout signature is HMAC-SHA256 of order|payment with the key secret; a changed id fails"`: build the expected value with `createHmac` in the test.
  - `"webhook signature covers the exact raw body"`: one changed byte fails.
  - `"createOrder sends paise, INR and the booking receipt with Basic auth to the configured base"`: inject `runtime.fetch` and assert URL, method, the `Authorization` header and the JSON body `{ amount, currency: "INR", receipt, notes }`.
  - `"a Razorpay error becomes RazorpayError without leaking the request"`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** `razorpay.ts`.
- [ ] **Step 4: Update** the CSP in `next.config.ts` exactly as in Global Constraints. Add the production guard for `RAZORPAY_API_BASE`, and the four variables, with comments, to `.env.example`.
- [ ] **Step 5: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 8: Checkout and verify routes, and `recordPayment()` (2 days)

**Files:**
- Create: `src/app/api/checkout/route.ts`
- Create: `src/app/api/checkout/verify/route.ts`
- Modify: `src/lib/db.ts` (`recordPayment`, outbox `kind`)
- Test: `tests/payments.test.mjs`, `tests/reservation.test.mjs` (Postgres statement shape)

**Interfaces:**
- Outbox: `NotificationJob.kind?: "requested" | "confirmed" | "refunded"`. Absent means `requested`. Postgres adds a `kind TEXT DEFAULT 'requested'` column. A new kind's id is `bookingId + ":" + kind`, inserted with `ON CONFLICT (id) DO NOTHING`.
- Produces:
  - `recordPayment(p: { orderId: string; paymentId: string; amountPaise: number; currency: string; now?: Date }): Promise<{ outcome: "confirmed" | "already-paid" | "late-unavailable" | "mismatch" | "unknown-order"; booking: Booking | null }>`
    - `mismatch` (amount differs from `amountDuePaise` or the currency isn't INR) changes nothing and is logged as `payment.mismatch`.
    - `already-paid` for the same `paymentId`.
    - If the hold has expired, availability is checked again with `ignoreBookingId`. When the room is short, the booking stays unpaid and the outcome is `late-unavailable`, which tells the caller to refund.
    - In Postgres this is one transaction: advisory lock, guarded `UPDATE … RETURNING`, outbox insert.
  - `POST /api/checkout`:
    - Body: the `/api/book` stay and contact fields, plus `couponCode`, plus the `website` honeypot.
    - Same `contactError()`/`resolveStay()`/`resolveCoupon()` rules as `/api/book`.
    - Rate limit 8 per client.
    - The room must be `onlineBookable`, and `guests <= maxGuests × roomsRequested`.
    - Then `quoteStay()` → `holdBooking()` → `createOrder({ amountPaise: quote.payNowPaise, receipt: booking.id, notes: { bookingId } })` → `setBookingOrder()`.
    - On a `createOrder` failure: `endHold(id, "failed")` and 502 "Payment could not be started. Please try again."
    - 409 `{ error, soldOut: true }` on `SoldOutError`.
    - 503 `{ error, requestOnly: true }` when the switch is off.
    - 201 `{ reference, orderId, keyId, amountPaise, currency: "INR", holdExpiresAt, checkoutTimeoutSeconds, quote, prefill: { name, email, contact } }`.
  - `POST /api/checkout/verify`:
    - Body: `{ reference, razorpay_order_id, razorpay_payment_id, razorpay_signature }`.
    - A bad signature gives 400. The order must belong to `reference`.
    - It looks up the payment with `fetchOrderPayments()`. Only a `captured` payment is passed to `recordPayment()`; an `authorized` one answers `{ status: "processing" }`.
    - `late-unavailable` calls `createRefund(full)` and answers `{ status: "refunded" }`.
    - Otherwise `{ status: "confirmed", receipt: { reference, roomType, checkin, checkout, roomsRequested, guests, paidPaise, payAtHotelPaise } }`.

- [ ] **Step 1: Write the failing tests:**
  - `"checkout holds the room, creates an order for the pay-now amount and returns only what Checkout needs"`.
  - `"checkout never uses a browser-sent amount"`: a body with `amountPaise: 100` still creates an order for the quoted amount.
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
- Modify: `src/lib/db.ts` (`claimWebhookEvent`, `recordRefund`)
- Test: `tests/payments.test.mjs`

**Interfaces:**
- Produces:
  - `claimWebhookEvent(eventId: string): Promise<boolean>`: false when already seen. Postgres uses `payment_webhook_events (id TEXT PRIMARY KEY, received_at TIMESTAMPTZ DEFAULT NOW())` with `INSERT … ON CONFLICT DO NOTHING RETURNING id`; JSON uses `DB.paymentWebhookEvents?: string[]`, capped at 5000, newest kept.
  - `recordRefund(r: { bookingId: string; refundId: string; amountPaise: number; status: Refund["status"] }): Promise<Booking | null>`. It upserts by `refundId` and recomputes `amountRefundedPaise` from the processed refunds. `paymentStatus` becomes `refunded` when refunded equals paid, or `partially-refunded` when it is less. The first processed refund queues a `refunded` notification.
  - The route:
    - Reads the raw text (cap 64 KB, 413 above). Gives 400 without a valid `X-Razorpay-Signature`.
    - Claims `x-razorpay-event-id`, then dispatches:
      - `order.paid` / `payment.captured` → `recordPayment()` (with `late-unavailable` → `createRefund` full + `recordRefund(pending)`)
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
- Modify: `src/lib/notifications.ts`
- Modify: `src/lib/db.ts` (`expiredHolds`)
- Test: `tests/payments.test.mjs`, `tests/reservation.test.mjs`

**Interfaces:**
- Produces:
  - `expiredHolds(before: Date): Promise<Booking[]>`: online bookings still `pending` whose `holdExpiresAt < before`.
  - `reconcilePayments(now = new Date()): Promise<{ confirmed: number; expired: number; refunded: number; flagged: number }>`. It processes holds more than 30 minutes past expiry:
    - a `captured` payment → `recordPayment()`;
    - only `authorized` → flagged (logged `payment.authorized_not_captured`, left pending for staff);
    - nothing → `endHold(id, "expired")`.
  - The cron route also returns `{ payments }` from `reconcilePayments()` and runs it only when `razorpayConfigured()`.
- Notification bodies:
  - `event` is `reservation.requested` | `reservation.confirmed` | `reservation.refunded`, chosen by `kind`.
  - Confirmed and refunded bodies add `payment: { paidPaise, refundedPaise, payAtHotelPaise, paymentId }`.
  - Confirmed: `instructions.guest = "Send the booking confirmation with dates, room, amount paid and amount due at the hotel."`.
  - Requested keeps today's text.

- [ ] **Step 1: Write the failing tests:**
  - `"reconciliation confirms captured payments it missed, flags authorized ones and expires the rest"`.
  - `"confirmed and refunded notifications carry the payment amounts; requested ones are unchanged"`.
  - `"the cron route skips payments while Razorpay is not configured"`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

## Phase 4: Guest flow

### Task 11: Instant booking on `/book` (3 days)

**Files:**
- Modify: `src/app/book/page.tsx`
- Create: `src/components/booking/RoomResults.tsx`
- Create: `src/components/booking/PayStep.tsx`
- Create: `src/components/booking/useRazorpayCheckout.ts`
- Modify: `src/components/RequestReceipt.tsx` (a confirmed variant)
- Modify: `src/app/globals.css` (page and section blocks)
- Modify: `src/app/book/layout.tsx` (the description depends on the flow, so it says "Book a room online or send a request for an event or meal.")
- Test: `e2e/book-instant.spec.ts`, `e2e/razorpay-stub.ts`, `e2e/global-setup.ts`, `playwright.config.ts`

**Interfaces:**
- Consumes: `/api/availability`, `/api/checkout`, `/api/checkout/verify`.
- Produces:
  - `useRazorpayCheckout(): { open(o: { keyId; orderId; amountPaise; name; prefill; timeoutSeconds }): Promise<{ razorpay_order_id; razorpay_payment_id; razorpay_signature } | { dismissed: true } | { failed: string }> }`. It loads `https://checkout.razorpay.com/v1/checkout.js` once.
- Flow for room stays:
  1. Dates, guests and rooms → "Check availability".
  2. A result card for each room type: total price including taxes, pay now / pay at hotel, "Only N left", and the reason when it isn't bookable.
  3. Choose → contact details and special requests.
  4. "Pay ₹X securely" → Checkout.
  5. On success, verify, then show the confirmed receipt. "Processing" shows "We're confirming your payment; this page will update" and polls verify every 5 seconds for up to 2 minutes.
  6. On dismiss, a "Pay now" button reopens the same order, with a countdown to `holdExpiresAt`. At expiry: "Your hold has ended. Please check availability again."
  7. `soldOut` or `requestOnly` answers go back to the results with a message.
- Rooms that aren't bookable, and events and dining, keep the current request form.
- E2E:
  - `e2e/razorpay-stub.ts` is an HTTP server on port 3199 that implements the three REST paths in memory.
  - Playwright sets `RAZORPAY_API_BASE=http://localhost:3199`, `RAZORPAY_KEY_ID=rzp_test_e2e`, the test secrets, and `onlineBooking` on in the seeded E2E DB.
  - `page.route("https://checkout.razorpay.com/v1/checkout.js")` serves a stub `window.Razorpay` that signs `order|payment` with the E2E key secret through `crypto.subtle`, then calls `handler`, or `modal.ondismiss` when the test asks for a dismissal.

- [ ] **Step 1: Write the failing E2E tests:**
  - `"a guest books and pays for a room and gets a confirmed receipt"`: the receipt shows "Confirmed", the amount paid and the reference. `/track` with that reference shows "Confirmed".
  - `"closing the payment window keeps the hold; Pay now reopens the same order"`: the stub sees a single order.
  - `"a sold-out room cannot be paid for"`: the inventory-1 room is held by an earlier test booking, so its card shows "Sold out for these dates".
  - `"events and dining still send a request with no payment"`: today's `e2e/book.spec.ts` keeps passing unchanged.
- [ ] **Step 2: Run** `npm run test:e2e`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the components and the flow.
- [ ] **Step 4: Run** `npm run test:e2e`. Expected: PASS (all specs).

### Task 12: Payment state on `/track` and the receipt (1 day)

**Files:**
- Modify: `src/app/api/track/route.ts`
- Modify: `src/components/TrackRequest.tsx`
- Modify: `src/components/RequestReceipt.tsx`
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- `/api/track` adds `payment: null | { status: Booking["paymentStatus"]; paidPaise; refundedPaise; payAtHotelPaise; totalPaise }`. It is still never contact details, and never `paymentId` or `orderId`.

- [ ] **Step 1: Write the failing test** `"tracking shows payment totals for online bookings and nothing for requests"`. It asserts the JSON keys exactly, with no `paymentId` or `orderId`.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** the route and both components. Online bookings show "Confirmed · Paid ₹X · ₹Y at the hotel" and, once refunded, "Refunded ₹Z". Requests keep today's wording.
- [ ] **Step 4: Run** `npm test` and `npm run test:e2e`. Expected: PASS.

---

## Phase 5: Admin

### Task 13: Rates & availability section (2.5 days)

**Files:**
- Create: `src/components/admin/AvailabilityView.tsx`
- Create: `src/app/api/occupancy/route.ts`
- Modify: `src/components/admin/Sidebar.tsx` (section `availability`)
- Modify: `src/app/admin/page.tsx`
- Modify: `src/app/admin/admin.css`
- Modify: `src/lib/i18n.ts`
- Test: `tests/reservation.test.mjs`, `e2e/staff-tools.spec.ts`

**Interfaces:**
- Produces: `GET /api/occupancy?month=YYYY-MM`, admin only, answering `{ month, rooms: { roomId; name; nights: { night; inventory; blocked; used; free; rate }[] }[] }`, built from `getOccupancy()`, `freeByNight()` and `rateForNight()`.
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
- Modify: `src/components/admin/RequestTable.tsx` (payment chip and detail)
- Create: `src/components/admin/RefundDialog.tsx`
- Modify: `src/components/admin/status.tsx` (payment tones)
- Modify: `src/app/api/bookings/export/route.ts` (paid, refunded and status columns)
- Modify: `src/lib/i18n.ts`
- Test: `tests/payments.test.mjs`

**Interfaces:**
- Produces: `POST /api/bookings/refund`, admin only, with body `{ id: string; amountPaise: number; cancel: boolean }`.
  - `amountPaise` must be between 0 and `amountPaidPaise − amountRefundedPaise`; anything else gives 400.
  - It calls `createRefund(paymentId, amountPaise, { bookingId })` when the amount is above 0, then `recordRefund({ status: "pending" })`.
  - With `cancel`, it sets `bookingStatus: "cancelled"` (rooms are freed at once).
  - It answers `{ item }` and records `recordChange(actor, "refund", "bookings", id, { reference: shortReference(id), amountPaise })`. `ChangeDetails` in `admin-route.ts` gains `amountPaise?: number`, and `describeChange()` shows it in rupees.
  - A Razorpay failure gives 502 with Razorpay's error code, and nothing changes.
- The dialog pre-fills `suggestedRefundPaise()` and shows the rule applied, plus the paid and refunded totals.

- [ ] **Step 1: Write the failing tests:**
  - `"staff refund up to what was paid and not yet refunded; cancelling frees the rooms"`.
  - `"a refund larger than the remaining amount is refused"`.
  - `"a Razorpay refund error changes nothing"`.
  - `"CSV export includes payment status and amounts in rupees"`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the route, the dialog, the table chip and the detail block ("Paid ₹X · Payment id … · Refunds …").
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task 15: Overbooking guard for staff (1 day)

**Files:**
- Modify: `src/app/api/bookings/route.ts` (POST and PATCH)
- Modify: `src/components/admin/BookingForm.tsx`
- Modify: `src/app/admin/page.tsx` (status change)
- Modify: `src/lib/validation.ts` (`allowOverbook` boolean on both)
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- A staff POST with `status: "confirmed"`, or a PATCH to `bookingStatus: "confirmed"` or `"checked-in"`, on a room stay checks `availableUnits(…, ignoreBookingId)`.
- When short, the answer is 409 `{ error, overbooked: true, shortNights: string[] }`.
- Sent again with `allowOverbook: true`, it saves and records `recordChange(actor, "status" | "create", "bookings", id, { reference, status, overbooked: true })`. `ChangeDetails` gains `overbooked?: boolean`, and `describeChange()` adds "(overbooked)" in en and hi.

- [ ] **Step 1: Write the failing test** `"staff confirming beyond inventory get a 409 they can override, and the override is logged"`.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** the server check and a confirm dialog in the admin ("These nights are already full: … Confirm anyway?").
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task 16: Setup status and revenue analytics (1 day)

**Files:**
- Modify: `src/components/admin/SetupView.tsx`
- Modify: `src/components/admin/Analytics.tsx`
- Modify: `src/lib/i18n.ts`
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- Setup shows "Razorpay: test mode / live mode / not configured", the webhook URL to paste into the Dashboard (`<site>/api/payments/webhook`) and the event list from Global Constraints.
- Analytics adds amounts paid, refunded and net per month (online bookings only), and replaces the "no revenue" note and comment.

- [ ] **Step 1: Write the failing test** `"monthly payment totals count paid and refunded amounts once per booking"`, against a pure helper `paymentTotalsByMonth(bookings: Booking[]): { month: string; paidPaise: number; refundedPaise: number }[]` exported from `src/components/admin/format.ts`.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

## Phase 6: Policies, copy and docs

### Task 17: Terms, refund policy, copy and documentation (1.5 days)

**Files:**
- Create: `src/app/terms/page.tsx`
- Create: `src/app/cancellation-refund/page.tsx`
- Modify: `src/components/Footer.tsx` (links)
- Modify: `src/app/sitemap.ts`
- Modify: `src/app/privacy/page.tsx` (Razorpay as processor, no card data stored)
- Modify: `src/lib/hotel-content.ts` (FAQs, `DEFAULT_SETTINGS.providers` adds "Razorpay (payments)")
- Modify: `src/components/GuestClarity.tsx`
- Modify: `src/app/rooms/[slug]/page.tsx`
- Modify: `src/app/guest-information/page.tsx`
- Modify: `src/lib/i18n.ts` (the deposits hint)
- Modify: `CLAUDE.md` ("Reservations are requests" and the payment rule)
- Modify: `README.md`
- Modify: `.env.example`
- Test: `tests/reservation.test.mjs`, `e2e/pages.spec.ts`

**Interfaces:**
- Both pages are server components with `revalidate = 300` and a `description`. They read `getSettings()`, and the refund rules are rendered from `settings.refundRules`.
- Terms covers: booking, the payment-now/payment-at-hotel split, the hold, the price including GST, check-in identification, service delivery (the stay is provided on the booked dates), governing law (India), and contact.
- Wording rule: "No payment is taken" only where the request flow applies. Every page tells the truth for both flows while the switch is off or on, because the copy depends on `settings.onlineBooking`.

- [ ] **Step 1: Write the failing test** `"refund policy page lists the configured rules"`. The page module is rendered with mocked settings, and the rule percentages appear in order.
- [ ] **Step 2: Write the failing E2E test** `"terms and cancellation pages are reachable from the footer"`.
- [ ] **Step 3: Run** both. Expected: FAIL.
- [ ] **Step 4: Implement** the pages and copy, and rewrite the CLAUDE.md sections (online bookings, holds, payments, webhook, refunds, master switch).
- [ ] **Step 5: Run** the full verification list. Expected: PASS.

---

## Phase 7: Hardening and launch

### Task 18: End-to-end coverage of failure paths (2 days)

**Files:**
- Modify: `e2e/book-instant.spec.ts`
- Modify: `e2e/razorpay-stub.ts` (stub controls: fail the next order, mark a payment authorized only, deliver a webhook)

- [ ] **Step 1: Write the E2E tests:**
  - `"the order cannot be created: the guest sees an error and the room is free again"`.
  - `"payment is authorized but not captured: the guest sees processing, not confirmed"`.
  - `"the webhook confirms a booking whose browser never returned"`: close the page after payment, deliver the webhook from the stub, and `/track` shows "Confirmed".
  - `"admin refunds half and cancels; /track shows the refund"`.
- [ ] **Step 2: Run** `npm run test:e2e`. Expected: PASS after any fixes, each fix with a unit test in the owning task's test file.

### Task 19: Postgres concurrency test on a real database (1.5 days)

**Files:**
- Create: `tests/postgres.integration.mjs` (not matched by `tests/*.test.mjs`, so `npm test` skips it)
- Modify: `package.json` (`"test:pg": "node --test tests/postgres.integration.mjs"`)

- [ ] **Step 1: Write the tests.** They run only when `TEST_DATABASE_URL` is set (a throwaway Neon branch) and call `initDB()` and `prepareStorage()` first.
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
  5. Test-mode bookings on Preview: success, dismiss, failure, refund, late webhook.
  6. Domain submitted for Razorpay's website review (Terms, Refund, Privacy, Contact pages live).
  7. Live keys go into Production.
  8. Rooms get inventory and rates.
  9. GST and refund rules confirmed.
  10. Switch `onlineBooking` on.
  11. One real ₹1 test booking, refunded.
  12. Rollback: switch off. Requests keep working, and paid bookings and refunds still work from the admin.
- [ ] **Step 2: Run** the full verification list and `npm run test:e2e` one last time. Expected: PASS.
