# New Booking Panel, Refined: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (if the skill is available in your environment) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Leave every box unchecked until the step has actually been done and its pass criterion seen.

**Goal:** Make the New booking side panel quick to use on the phone: type cards, a live summary, steppers, a segmented status control and a tighter guest section. The API, validation and what gets saved stay exactly as they are.

**Architecture:**
- A presentation change to `src/components/admin/BookingForm.tsx`, plus its CSS (`src/app/admin/admin.css`) and strings (`src/lib/i18n.ts`).
- The only logic (clamping counts, stepping, working out the summary's dates) is pure helpers in `src/components/admin/format.ts`, with unit tests.
- End-to-end checks run against the Playwright server's isolated JSON store.

**Tech Stack:** React 19.3 client component, plain CSS, node:test (transpile-and-mock loader), Playwright 1.65 (Chromium).

**Spec:** `docs/superpowers/specs/2026-11-28-booking-panel-refined-design.md` (the source of truth for the UI).

## Decisions needed before implementation

The repository was reviewed on 28 Nov 2026 (branch `fix/review-staff-tools`, HEAD `e9e5a72`). Each item names the default this plan follows if nobody decides otherwise.

- **D1: The feature already exists.** `BookingForm.tsx` already has type cards, the summary, steppers and the segmented status. `clampCount` exists at `src/components/admin/format.ts:126`, and its test is at `tests/reservation.test.mjs:2075`. So Task 1's red step cannot fail on this tree.
  - **Default:** Task 1 checks a precondition and becomes verify-only when the helper is present. The rest of the plan revises the existing panel instead of building it from scratch.
- **D2: Panel width.** The CSS has `min(540px, 100vw)` (`admin.css:1489`); the spec says about 520px.
  - **Default:** 520px.
- **D3: Room count in the summary.** It is shown only when more than 1 room is chosen (`BookingForm.tsx:252`); the spec says "type × rooms".
  - **Default:** always show "× N" for room bookings, never for events or dining.
- **D4: City and notes.** City is full width (`BookingForm.tsx:351`); the spec says "city + notes" on one row.
  - **Default:** city and notes side by side, each half width. On screens 900px or narrower they stack into one column, through the existing media query.
- **D5: Offer code.** The offer-code select (`BookingForm.tsx:363–383`) isn't in the spec.
  - **Default:** keep it, full width after city and notes, because the spec rules out changing what gets saved.
- **D6: Missing or invalid dates.** The spec doesn't say what the summary shows.
  - **Default:** the rules in Task 2, which add two strings.

No conflict was found between the spec and the server's limits (see the next section).

## Verified repository facts

- **Server limits** (`resolveStay()` in `src/lib/reservation.ts`, used by `POST /api/bookings`):
  - Rooms: whole number 1–10, room stays only.
  - Guests: whole number from 1 to 300 for `Banquet hall` and active `Banquet - <package>`, and from 1 to 20 for rooms **and** `Dining enquiry`.
  - Dates: check-in today or later (Asia/Kolkata), at most 2 years ahead. Room stays need a check-out after check-in, at most 90 nights later.
  - Contact: name required (cut to 100 characters); phone 10–15 digits and at most 25 characters; email optional, at most 150 characters.
  - City and special requests are cut to 100 and 500 characters (cut short, not rejected).
  - Status: `pending` or `confirmed`, and `confirmed` when absent.
  - Unknown fields give 400. The allowed fields are `STAFF_BOOKING_FIELDS` in `src/app/api/bookings/route.ts`.
- **What the form sends today** (`BookingForm.tsx:168–183`):

  | Type | Fields sent |
  |---|---|
  | Room | `name, mobile, email, city, roomType` (the room's name), `roomId` (when the room has one), `roomsRequested, checkout, checkin, guests, specialRequests, bookingStatus`, and `couponCode` only when one is chosen |
  | Banquet hall | `name, mobile, email, city, roomType: "Banquet hall", checkin, guests, specialRequests, bookingStatus`, and `couponCode` when chosen. No `roomId`, `roomsRequested` or `checkout`. |
  | Package | The same as Banquet hall, with `roomType: "Banquet - <package name>"` |
  | Dining | The same as Banquet hall, with `roomType: "Dining enquiry"` |

- **What gets saved:**
  - Event and dining records have `checkout: ""`, `roomsRequested: 0` and no `roomId`.
  - Every staff booking has `source: "staff"` and no notification row.
  - `guests` and `roomsRequested` are clamped again in the payload (`clampCount`) as a safety net.
- **Closing the panel:** `dirty` compares the form's values with its starting values (`BookingForm.tsx:136`).
  - There are four ways to close: the header ✕, Cancel, Escape (the dialog's `cancel` event in `Modal`, `ui.tsx:48`) and a backdrop click (`ui.tsx:52`). All four call `close()`.
  - When the form is dirty, `close()` asks "Discard your changes?" ("Discard changes", danger). Nothing closes while saving (`busy`).
- **Callers:**
  - `src/app/admin/page.tsx:702` renders `<BookingForm rooms packages offers initial onSaved onClose>`.
  - It opens from Requests → "New booking" (`page.tsx:600`) and from clicking an empty future day in the calendar (`page.tsx:633`, which passes `{ date }`).
- **Strings:** every key `BookingForm.tsx` uses exists in both en and hi (checked with a script on 28 Nov). Note that `admin.opt.events` is already "Events and dining".
- **Isolated data:** Playwright runs `next dev` on :3100 with `HOTEL_DB_FILE=e2e/.data/db.json`. `e2e/global-setup.ts` copies `data/db.json` there and never writes `data/db.json`. `e2e/.data/` and `test-results/` are gitignored.
- **Theme and language:** set with `localStorage` `theme` (`light` or `dark`) and `lang` (`en` or `hi`). The admin reads both before paint or on load.

## Global Constraints

- **Limits:** rooms 1–10; guests 1–20 for rooms and dining, 1–300 for events. Status values `confirmed` and `pending`, default `confirmed`.
- **No changes outside the panel:** the API, `STAFF_BOOKING_FIELDS`, `resolveStay()`/`contactError()`, what gets saved, and the content edit drawers (`CollectionEditor`) all stay untouched.
- **Accessibility:**
  - The type cards form one native radio group (`name="bk-type"`) inside a `<fieldset>` with a legend.
  - Steppers are `type="button"` buttons labelled "Decrease: <field>" and "Increase: <field>" around an `<input type="number">` labelled by its `<label>`.
  - The summary is `aria-live="polite"`.
- **Design rules:** one accent (brass: `--a-accent` / `--a-accent-fill`); radii 6px for controls, 10px for panels and cards, 999px for chips and the segmented control. Every new admin string goes in `src/lib/i18n.ts`, in en and hi. No new dependencies.
- **Tests:** `format.ts` must keep **no imports**, because `tests/reservation.test.mjs` loads it with `load()` and no mocks.
- **No commits** unless the user asks.

## Review Focus

- **Room → Event → Room with 250 guests:** the room-only fields and the summary's check-out and nights disappear for the event, and the event cap is 300. Back on Room, the input, the summary and the sent payload all say 20 (Task 2 step 4, Task 3 step 2).
- **Typing 0 or 50, then pressing − or +:** the result is in range, exactly one step is applied, and that holds whether or not the click blurred the input first. Today the "−" button is `disabled` when the typed value is 0, so the click does nothing (`BookingForm.tsx:59`). Covered by Task 2 steps 2 and 4.
- **Many active packages with long names, including an unbroken 60-character word:** the cards wrap and nothing overflows the 520px panel or a 390px screen (Task 3 step 2).
- **Closing:** a clean form closes at once through each of the four ways; a dirty one asks first through each of them (Task 3 step 2).
- **Dates cleared or half typed** (a native date input then reports `""`): the summary shows a prompt instead of a blank or an arrow to nothing, and the browser's own date validation still stops the save (Task 2 steps 2 and 4).

---

### Task 1: Clamp helper

**Files:**
- Modify: `src/components/admin/format.ts`
- Test: `tests/reservation.test.mjs`

**Interfaces:**
- Produces: `clampCount(value: string | number, min: number, max: number): number`.
  - It returns `Math.floor(Number(value))`, kept within `[min, max]` inclusive.
  - Anything that isn't a finite number becomes `min`. `""` becomes 0 and is then clamped to `min`.

- [ ] **Step 1: Precondition.** Run `grep -n "export function clampCount" src/components/admin/format.ts`.
  - **Pass:** no output; go on to Step 2.
  - If it prints a line (it prints `126:` on the reviewed tree), the helper and test already exist. Follow D1: write "helper present, red step not reproducible" next to Steps 2–4, leave them unchecked, and go to Step 5.
- [ ] **Step 2: Write the failing test** `"booking steppers stay within the server's limits"` in `tests/reservation.test.mjs`, loading `format` with `load("src/components/admin/format.ts")`:
  ```js
  assert.equal(format.clampCount("0", 1, 10), 1);
  assert.equal(format.clampCount(11, 1, 10), 10);
  assert.equal(format.clampCount("abc", 1, 20), 1);
  assert.equal(format.clampCount("2.7", 1, 20), 2);
  assert.equal(format.clampCount(250, 1, 20), 20);
  ```
- [ ] **Step 3: Run** `node --test --test-name-pattern="booking steppers" tests/reservation.test.mjs`.
  - **Pass:** the run exits non-zero, the failing test is "booking steppers stay within the server's limits", and the error shows that `clampCount` is missing (for example `format.clampCount is not a function`; the exact wording can vary).
- [ ] **Step 4: Implement** `clampCount` in `format.ts` as described under Interfaces, adding no imports.
- [ ] **Step 5: Run** the focused command from Step 3, then `npm test`.
  - **Pass:** the focused run reports `pass 1`, `fail 0`, and `npm test` reports `fail 0`.

### Task 2: New booking drawer

**Files:**
- Modify: `src/components/admin/format.ts` (two pure helpers)
- Modify: `src/components/admin/BookingForm.tsx`
- Modify: `src/app/admin/admin.css` (the "New booking panel" block at about `admin.css:1488–1703`, and the 900px media block)
- Modify: `src/lib/i18n.ts`
- Test: `tests/reservation.test.mjs`, `e2e/booking-panel.spec.ts` (new)

**Interfaces:**
- Consumes: `clampCount` (Task 1), and the existing `formatDay`, `daysBetween`, `addDays`, `counted`, `HALL`, `DINING`, `PACKAGE_PREFIX` and `roomValue`.
- Produces, in `format.ts` (no imports):
  - `stepCount(raw: string, delta: 1 | -1, min: number, max: number): string`, which returns `String(clampCount(clampCount(raw, min, max) + delta, min, max))`. Applying it after a blur or without one gives the same result, so a click always applies exactly one step.
  - `stepperBounds(raw: string, min: number, max: number): { atMin: boolean; atMax: boolean }`. A button is at its bound only when the input already *shows* that bound: `atMin = raw.trim() === String(min)` and `atMax = raw.trim() === String(max)`. An out-of-range value like `"0"` leaves both buttons enabled.
  - `summaryWhen(room: boolean, checkin: string, checkout: string)`, returning one of:
    - `{ kind: "none" }` when `checkin` is `""`
    - `{ kind: "day"; day: string }` for events and dining
    - `{ kind: "open"; checkin: string }` for a room whose `checkout` is `""` or not after `checkin`
    - `{ kind: "stay"; checkin: string; checkout: string; nights: number }` otherwise
- New i18n keys (en / hi):
  - `admin.summary.pickDate`: "Choose a date" / "तारीख चुनें"
  - `admin.summary.pickCheckout`: "Choose check-out" / "चेक-आउट चुनें"

**When counts are clamped** (the same rule for the rooms and guests inputs):

| Moment | What happens |
|---|---|
| Typing | Nothing is clamped; the raw text stays in state. The summary shows `clampCount(raw)`, and the browser's own `min`/`max`/`required`/step checks stay in force. |
| Blur | The input becomes `String(clampCount(raw, min, max))`, as `onBlur` already does (`BookingForm.tsx:73`). Empty becomes `min`. |
| Stepper click | `setValues(v => ({ ...v, [key]: stepCount(v[key], delta, min, max) }))` reads the latest state, so the result is the same whether or not the click blurred the input first. The buttons use `disabled={stepperBounds(...).atMin / .atMax}`. |
| Type change | `guests` becomes `clampCount(guests, 1, newMax)`, as `setType` already does (`BookingForm.tsx:142–147`). Choosing a room also sets `roomsRequested` to `clampCount(roomsRequested, 1, 10)`. |
| Submit | The browser's validation runs first, unchanged: pressing Enter with an out-of-range value focused shows the browser message and sends nothing. Clicking "Add booking" blurs, and therefore normalizes, first. The payload keeps its `clampCount` safety net (`BookingForm.tsx:176, 179`). |

**How the summary renders** (`<section aria-live="polite" aria-atomic="true" aria-label={t("admin.summary")}>`, sticky at the top of the panel body):

- **First line:**
  - Room: `<room name> × N`, always, where N = `clampCount(roomsRequested, 1, 10)`.
  - Banquet hall or a package: the banquet icon plus "Banquet hall" (translated) or the package name.
  - Dining: "Dining enquiry" (translated).
- **Second line**, from `summaryWhen`, with dates as `formatDay(d, locale, { weekday: "short", day: "numeric", month: "short" })`:
  - `none`: `admin.summary.pickDate`.
  - `day`: the date only (events and dining never show check-out or nights).
  - `open`: `<check-in> → admin.summary.pickCheckout`, with no nights.
  - `stay`: `<check-in> → <check-out>` plus `counted(t, "admin.nights", nights)`.
  - A past date that was typed in is shown as typed. The `min` attribute and the server still reject it, and the summary adds no message of its own.
- **Third line:** `counted(t, "admin.guestsCount", clampCount(guests, min, max))`, plus the status badge.

- [ ] **Step 1: Write the payload baseline E2E test** in `e2e/booking-panel.spec.ts`: `"room and event bookings send and save exactly what they did before"`.
  - Sign in with `signIn(page)` (`e2e/helpers.ts`), open Requests → "New booking", and fill a room booking.
  - Capture the request with `page.waitForRequest(r => r.method() === "POST" && new URL(r.url()).pathname === "/api/bookings")` and use `postDataJSON()`.
  - Assert the key set and values exactly as in the payload table above, including `guests` and `roomsRequested` as numbers.
  - Then read `E2E_DB_FILE` and assert the saved record: the same `roomType`/`roomId`/`checkin`/`checkout`/`guests`/`roomsRequested`, plus `bookingStatus`, `source: "staff"`, `city` and `specialRequests`.
  - Repeat with the Banquet hall card: no `roomId`/`roomsRequested`/`checkout` keys, and saved with `checkout: ""` and `roomsRequested: 0`.
  - **Pass (run before any code change):** `npx playwright test e2e/booking-panel.spec.ts -g "send and save"` passes against the untouched form. This records how the form behaves today.
- [ ] **Step 2: Write the failing unit tests** in `tests/reservation.test.mjs`:
  - `"stepper buttons step from the in-range value exactly once"`:
    ```js
    assert.equal(format.stepCount("50", -1, 1, 10), "9");
    assert.equal(format.stepCount("10", -1, 1, 10), "9");   // same result after a blur
    assert.equal(format.stepCount("50", 1, 1, 10), "10");
    assert.equal(format.stepCount("0", -1, 1, 10), "1");
    assert.equal(format.stepCount("0", 1, 1, 10), "2");
    assert.equal(format.stepCount("abc", 1, 1, 20), "2");
    assert.equal(format.stepCount("99", 1, 1, 20), "20");
    assert.equal(format.stepCount("3", 1, 1, 10), "4");
    ```
  - `"stepper buttons are disabled only at a bound the input already shows"`:
    ```js
    assert.deepEqual(format.stepperBounds("1", 1, 10), { atMin: true, atMax: false });
    assert.deepEqual(format.stepperBounds("10", 1, 10), { atMin: false, atMax: true });
    assert.deepEqual(format.stepperBounds("0", 1, 10), { atMin: false, atMax: false });
    assert.deepEqual(format.stepperBounds("50", 1, 10), { atMin: false, atMax: false });
    ```
  - `"booking summary dates for rooms, events and missing or invalid dates"`:
    ```js
    assert.deepEqual(format.summaryWhen(true, "", ""), { kind: "none" });
    assert.deepEqual(format.summaryWhen(false, "", ""), { kind: "none" });
    assert.deepEqual(format.summaryWhen(true, "2026-12-02", ""), { kind: "open", checkin: "2026-12-02" });
    assert.deepEqual(format.summaryWhen(true, "2026-12-02", "2026-12-02"), { kind: "open", checkin: "2026-12-02" });
    assert.deepEqual(format.summaryWhen(true, "2026-12-02", "2026-12-04"),
      { kind: "stay", checkin: "2026-12-02", checkout: "2026-12-04", nights: 2 });
    assert.deepEqual(format.summaryWhen(false, "2026-12-02", "2026-12-04"), { kind: "day", day: "2026-12-02" });
    ```
  - Run `node --test --test-name-pattern="stepper buttons|booking summary dates" tests/reservation.test.mjs`.
  - **Pass:** 3 failures, each because the helper is missing.
- [ ] **Step 3: Implement the three helpers** in `format.ts`, with no imports.
  - Run the same command. **Pass:** `pass 3`, `fail 0`.
- [ ] **Step 4: Change `BookingForm.tsx`** as follows:
  1. **Stepper:** take an `onStep(delta)` prop that applies `stepCount` through a functional `setValues`. Use `stepperBounds` for `disabled`. Keep `type="button"`, the `aria-label`s `t("admin.decrease") + ": " + label` / `t("admin.increase") + ": " + label`, `inputMode="numeric"`, `min`, `max`, `required` and the existing `onBlur` clamp.
  2. **`setType`:** also normalize `roomsRequested` when the new type is a room. The guest clamp stays as it is.
  3. **Type cards:**
     - Order: rooms (the `r.rate` subtitle when set), then Banquet hall, each active package (`capacity || price` subtitle), then Dining enquiry.
     - Keep a single native radio group `name="bk-type"` in the fieldset with the legend `admin.f.type`.
     - Replace the two inner `role="radiogroup"` wrappers (`BookingForm.tsx:282, 289`) with `role="group"` plus `aria-labelledby` pointing at each group label's new `id` (`bk-group-rooms`, `bk-group-events`), so screen readers announce one radio set.
  4. **Summary:** render as specified above, adding `aria-atomic="true"`.
  5. **Guest fields:** name (full), phone + email, city + notes (remove `full` from city and notes), then the offer select (full, unchanged, only when coded offers exist). The `maxLength`s stay as they are: 100, 25, 150, 100, 500.
  6. **Status:** keep the segmented control (native radios `name="bk-status"`, values `confirmed`/`pending`, default `confirmed`) and both hints.
  7. **Unchanged:** the dirty check (`dirty`, `close()`), the payload builder and `onSaved`/`onClose`.
  - **Pass:** `npx tsc --noEmit` and `npm run lint` exit 0.
- [ ] **Step 5: Change `admin.css`** (New booking panel block):
  - `.adm-drawer.booking { width: min(520px, 100vw); }`
  - `.adm-type-cards { grid-template-columns: repeat(auto-fill, minmax(min(140px, 100%), 1fr)); }`
  - `.adm-type-card { min-width: 0; }`, and `.adm-type-card .title, .adm-type-card .sub { overflow-wrap: anywhere; }`
  - `.adm-booking-summary` gets a style for the prompt text: `color: var(--a-muted)`, not italic.
  - Keep the selected card's brass border and tick (`admin.css:1601–1608`), the focus outline (`1609`, `1697`) and the 6/10/999 radii.
  - Confirm the footer is still outside the scrolling `.adm-drawer-body`; that is what makes it stick.
  - **Pass:** `npm run lint` and `npm run format:check` exit 0.
- [ ] **Step 6: Add the two i18n keys** in both the en and hi blocks.
  - **Pass:** a rerun of the key check (every `t("admin.…")` literal in `BookingForm.tsx` exists in both blocks) reports nothing missing, and `npm test` reports `fail 0`.
- [ ] **Step 7: Rerun the baseline from Step 1:** `npx playwright test e2e/booking-panel.spec.ts -g "send and save"`.
  - **Pass:** it still passes unchanged, so the payloads and saved records match today's behavior.

### Task 3: Verification

**Files:**
- Modify: `e2e/booking-panel.spec.ts`
- Output (gitignored): `test-results/booking-panel/*.png`

- [ ] **Step 1: Protect `data/db.json`.** In Git Bash, run `sha256sum data/db.json > "$TMPDIR/db-before.sha256"` (or use the session's scratch directory).
  - **Pass:** the file holds one hash line.
  - The E2E server only writes `e2e/.data/db.json`, so no backup is needed. If any manual check must use `npm run dev` against `data/db.json`, run it inside `cp data/db.json "$TMPDIR/db.json.bak"; trap 'cp "$TMPDIR/db.json.bak" data/db.json; sha256sum -c "$TMPDIR/db-before.sha256"' EXIT`, so the file is restored and checked even when a check fails.
- [ ] **Step 2: Add these tests** to `e2e/booking-panel.spec.ts` (`test.use({ viewport: { width: 1440, height: 900 } })` unless a test says otherwise):
  1. `"room → event → room keeps guests within each cap"`:
     - Choose the first room card. Then choose the "Banquet hall" card.
     - The `Rooms` spinbutton and the `Check-out` field have count 0, and the summary has no nights chip.
     - Fill Guests with `250` and blur: the value is `"250"` and the summary says "250 guests". Fill `301` and blur: the value is `"300"`. Fill `250` again.
     - Choose the room card: Guests is `"20"`, the summary says "20 guests", and Check-out and Rooms are visible again.
     - Submit. The captured body has `guests: 20`, and the saved record has `guests: 20`.
  2. `"dining caps guests at 20"`: choose "Dining enquiry", fill `25` and blur. **Pass:** the value is `"20"`, the summary says "20 guests", and there is no Check-out field.
  3. `"steppers after out-of-range typing stay in range and never submit"`:
     - Count POSTs to `/api/bookings`.
     - Rooms: fill `50`, click "Decrease: Rooms": the value is `"9"`. Fill `0`, click "Decrease: Rooms": `"1"`. Fill `0`, click "Increase: Rooms": `"2"`.
     - Guests on a room: fill `99`, click "Increase: Guests": `"20"`.
     - Then fill `3` to prove the input is still editable: the value is `"3"`.
     - **Pass:** each value matches, the summary agrees, and the POST count is 0.
  4. `"keyboard, names and live region"`:
     - Tab to the checked type card and press ArrowRight. The next card becomes checked, and its `.adm-type-card` has a computed `outline-style` other than `none`.
     - Tab to the status control and press ArrowRight. "Pending" becomes checked and is visibly focused.
     - `getByRole("spinbutton", { name: "Rooms" })`, `getByRole("spinbutton", { name: "Guests" })` and the four Decrease/Increase buttons all resolve.
     - The summary has `aria-live="polite"` and `aria-atomic="true"`.
     - With `localStorage.lang = "hi"`: the heading is "नई बुकिंग", the summary label is "बुकिंग सारांश", and the button names start "घटाएँ:" / "बढ़ाएँ:".
  5. `"clean and dirty close through every close action"`:
     - For each of ✕, Cancel, Escape and a backdrop click (click at `{ x: 10, y: 10 }`): with the form untouched, the dialog closes and no confirm appears.
     - After filling the name: the confirm "Discard your changes?" appears. Its Cancel keeps the panel open with the name intact; "Discard changes" closes it.
  6. `"screenshots: room and event, light and dark"`:
     - `page.addInitScript` sets `localStorage.theme` to `light` or `dark`.
     - Save `test-results/booking-panel/{room,event}-{light,dark}.png` (4 files) at 1440×900, with the calendar visible beside the panel.
  7. `"many long packages wrap without overflow at desktop and narrow widths"`:
     - In `beforeAll`, POST 12 active packages to `/api/banquet` with the signed-in session. Names are about 80 characters each, and one contains an unbroken 60-character word. `afterAll` removes each with `DELETE /api/banquet?id=<id>`.
     - At 1440×900 and 390×844:
       - the dialog's `scrollWidth <= clientWidth`;
       - `document.documentElement.scrollWidth <= window.innerWidth`;
       - every card's bounding box lies inside `.adm-type-cards`.
     - After scrolling `.adm-drawer-body` to the bottom, the footer's bottom equals the viewport height and "Add booking" is visible and enabled.
- [ ] **Step 3: Run** `npx playwright test e2e/booking-panel.spec.ts`.
  - **Pass:** every test passes and the 4 PNGs exist.
  - Look at them and confirm: the selected card has the brass border and tick, long names wrap, the status control is readable in both themes, and there's no clipped text.
- [ ] **Step 4: Check `data/db.json`:** `sha256sum -c "$TMPDIR/db-before.sha256"`. **Pass:** `data/db.json: OK`.
- [ ] **Step 5: Run the full verification** (these commands come from `package.json` and CLAUDE.md):
  - `npx tsc --noEmit`
  - `npm run lint`
  - `npm run format:check`, plus `npx prettier --check e2e`, because `format:check` only covers `src` and `tests`
  - `npm test`
  - `npm run build`
  - `npm run test:e2e`
  - **Pass:** every command exits 0, `npm test` and `test:e2e` report no failures, and the build finishes with no type or lint errors.
