# Hotel updates of 14 December 2026: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the hotel's 14 December notes and photos to the redesign: new restaurant, bar and hall names, the
new menu, the travel partner strip, one rate per room with Premium renamed, and real room and lobby photos.

**Architecture:** This is mostly content. The names live in `src/lib/config.ts` constants, the menu in
`src/lib/navigation.ts`, and the built-in rooms and halls in `config.ts` with `data/db.json` matching them. There
are two new pieces of UI: a server component for the partner strip and a bar section on `/dining`. The photos are
resized once, by a throwaway script outside the repo.

**Tech Stack:** Next.js 16 app router, React 19, Tailwind + shadcn (`src/components/ui`), node:test unit tests
(`tests/reservation.test.mjs`), Playwright e2e (`e2e/`).

**Spec:** `docs/superpowers/specs/2026-12-14-hotel-dec14-updates-design.md`

**Worktree:** `D:\Clinet_Projects\hotel-ganga-imperial\.claude\worktrees\redesign` (branch `feat/redesign`). Run every
command there.

## Global Constraints

- Menu order and labels, exactly: `Rooms`, `Services`, `Re-Treat Bar`, `Dining`, `Banquet`, `Contact`.
- `RESTAURANT_NAME = "Triveni"`, `RESTAURANT_FULL_NAME = "Triveni Multi-Cuisine Restaurant"`,
  `BAR_NAME = "Re-Treat Bar"`. Never print "Restaurant restaurant".
- Halls: `Trisul` (slug `trisul`, up to 300 guests, fourth floor) and `Tarang` (slug `tarang`, up to 150 guests,
  lower level). Ids stay `hall-fourth-floor` and `hall-lower-level`.
- Rates, single only, `doubleRate: ""`: Deluxe `₹4,000/night`, Premium `₹5,000/night`, Suite `₹7,500/night`, Family
  `₹6,000/night`. No room keeps `sampleRate`.
- The second room: name `Premium Room`, slug `premium-room`, `previousSlugs: ["superior-room"]`, id `premium-room`.
- Partner strip copy: `Our travel partner: Atlas Tour & Travels, since 1983`. Plain text, no link.
- `/celebrations` and `/dining` keep their addresses. The home services section id is `services`, and the bar
  section id is `bar`.
- No login details, portraits or WhatsApp originals go into the repo. The repo is public.
- Copy never promises availability, confirmation or a discount, and never states a room fact the hotel hasn't
  approved.
- Before calling it done, run: `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`,
  `npm run build`, `npm run test:e2e`.

## Review Focus

1. **The navbar at 1101–1280 px with a larger browser font.** With two more links, the request button must stay on
   screen and the links must fold into the Menu before they overflow. The existing navbar e2e tests cover this, and
   they must pass unchanged in what they assert (Task 2).
2. **Old addresses.** `/rooms/superior-room` and `/book?room=superior-room` must reach the Premium Room. The first
   needs a new e2e assertion (Task 4). `/book?room=premium-room` must still work, since it is now the room's own
   address.
3. **Menu hash links from another page.** Clicking "Re-Treat Bar" on `/rooms` must land on `/dining` with the bar
   heading visible below the sticky header, not under it (e2e in Task 2). Clicking "Services" must land on the home
   page section.
4. **Disclosures after the photo swap.** With no sample room left, no room card, room page or `/book` slip may still
   say "Representative photo", and the halls (still sample) must keep saying it (e2e in Task 4).
5. **The home gallery appears.** It must show only real photos, at least `GALLERY_MINIMUM` (8), with alt text from
   the captions below (e2e in Task 4).

---

### Task 1: Restaurant and bar names

**Files:**
- Modify: `src/lib/config.ts:16-17`: replace `RESTAURANT_NAME = "Re-Treat"` with the three constants under Global
  Constraints, each with a one-line comment (named by the hotel on 14 December 2026; Re-Treat is the bar).
- Modify: `src/components/Dining.tsx:15-16,34`, `src/app/dining/page.tsx:21-22,52,56,77-78,160`,
  `src/components/Footer.tsx:17,69-70`, `src/components/Hero.tsx:45,52`, `src/app/layout.tsx:31`,
  `src/app/rooms/page.tsx:51`, `src/lib/seo.ts:85,99`
- Modify: `CLAUDE.md:62` (the restaurant in the JSON-LD)
- Test: `tests/reservation.test.mjs` (`SEO_CONFIG` at ~1352, the JSON-LD test at ~1369), `e2e/pages.spec.ts:5,146`,
  `e2e/booking-ways.spec.ts:17`

**Interfaces:**
- Produces: `RESTAURANT_NAME`, `RESTAURANT_FULL_NAME`, `BAR_NAME` exported from `@/lib/config`. Task 2 uses
  `BAR_NAME`.

Wording to use. The pattern is `${RESTAURANT_NAME} restaurant and ${BAR_NAME}`, which reads "Triveni restaurant and
Re-Treat Bar".
- The `/dining` h1 and the home Dining h2 use this pattern. So does the `/dining` meta title:
  `Triveni restaurant and Re-Treat Bar, Sarnath | Hotel Ganga Imperial`. So does the footer link.
- The `/dining` meta description and its lede paragraph name `RESTAURANT_FULL_NAME`. Example lede: "Triveni
  Multi-Cuisine Restaurant serves everything from breakfast to dinner, prepared by the hotel's own chefs, and the
  Re-Treat Bar is open in the evening."
- Hours labels (`openingHours()` and footer): `Triveni restaurant` and `Re-Treat Bar`.
- Hero: `the Triveni restaurant`.
- `layout.tsx` / `rooms/page.tsx`: "the Triveni restaurant".
- JSON-LD `department` restaurant `name`: `RESTAURANT_FULL_NAME`. The description: "the Triveni restaurant".
- WhatsApp texts: "book a table at Triveni".

- [ ] **Step 1: Update the tests first.** In `SEO_CONFIG`, set `RESTAURANT_NAME: "Triveni"` and add
  `RESTAURANT_FULL_NAME: "Triveni Multi-Cuisine Restaurant"`. Change both JSON-LD expectations to
  `{ "@type": "Restaurant", name: "Triveni Multi-Cuisine Restaurant", ... }`, keeping the `openingHours` value as it
  is. Then add a test:

```js
test("the restaurant is Triveni and Re-Treat is the bar (hotel, 14 December 2026)", () => {
  const config = load("src/lib/config.ts", {}, {});
  assert.equal(config.RESTAURANT_NAME, "Triveni");
  assert.equal(config.RESTAURANT_FULL_NAME, "Triveni Multi-Cuisine Restaurant");
  assert.equal(config.BAR_NAME, "Re-Treat Bar");
});
```

  In e2e, change `/dining`'s expected h1 to `Triveni restaurant and Re-Treat Bar` in both specs, and the hours term
  to `Triveni restaurant`.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL on the new test and the JSON-LD name.
- [ ] **Step 3: Implement** the constants and every usage listed above. Then run
  `git grep -n "Re-Treat\|RESTAURANT_NAME + \" restaurant\"" -- src`. Expected: only `BAR_NAME`'s definition contains
  "Re-Treat".
- [ ] **Step 4: Run `npm test` and `npx tsc --noEmit`.** Expected: PASS.
- [ ] **Step 5: Commit.** Stage the spec and this plan with it:
  `git add docs/superpowers/specs/2026-12-14-hotel-dec14-updates-design.md docs/superpowers/plans/2026-12-14-hotel-dec14-updates.md src tests e2e CLAUDE.md`,
  then commit with the message "Name the restaurant Triveni and the bar Re-Treat, as the hotel asked on 14 December".

### Task 2: The menu, the Services section and the bar section

**Files:**
- Modify: `src/lib/navigation.ts:8-13` (`NAV_LINKS`), `src/components/HeaderBar.tsx:41,362,371` (dropdown title
  "Banquet", comments), `src/lib/navigation-data.ts:24` (comment), `src/app/error.tsx:14` (comment)
- Modify: `src/components/Footer.tsx:18`: label `Banquet halls`
- Modify: `src/app/celebrations/halls/[slug]/page.tsx:69,74`, `src/app/celebrations/packages/page.tsx:35,39`:
  breadcrumb name `Banquet`
- Modify: `src/components/Facilities.tsx:72,92-93`: `id="services"`, `aria-labelledby="services-heading"`, h2
  `Services`. The paragraph becomes "A rooftop pool, a spa and a quiet lounge. Ask the hotel about opening times when
  you plan your stay."
- Modify: `src/app/rooms/[slug]/page.tsx:195`: `href="/#services"`, text `See the services`
- Modify: `src/app/dining/page.tsx`: a new `Section` with `id="bar"` and `aria-labelledby="bar-heading"`, between
  `PageIntro` and the menu section
- Modify: `CLAUDE.md:26` (the navbar's link list, and the dropdown name "Banquet")
- Test: `e2e/navbar.spec.ts`, `e2e/booking-ways.spec.ts` (the "Weddings & events" button names), `e2e/pages.spec.ts`

**Interfaces:**
- Consumes: `BAR_NAME` from Task 1.
- Produces: `NAV_LINKS` entries `{ href: "/rooms", label: "Rooms" }`, `{ href: "/#services", label: "Services" }`,
  `{ href: "/dining#bar", label: BAR_NAME }`, `{ href: "/dining", label: "Dining" }`,
  `{ href: "/celebrations", label: "Banquet" }`, `{ href: "/contact", label: "Contact" }`. Keep `as const`, or type
  it so `HeaderBar` still compiles.

Bar section content:
- `SectionHeader` with h2 `{BAR_NAME}` and the paragraph "The hotel's bar, for a drink in the evening."
- A `dl` with one row: label `Opening hours`, value `settings.barHours`. Leave the row out when it is empty.
- No photo, no prices.

`HeaderBar` already picks the dropdown by `link.href === "/celebrations"`, so that keeps working. Its `current()`
never matches the hash links, so neither "Services" nor "Re-Treat Bar" is marked current. That is intended.

- [ ] **Step 1: Update the e2e tests first.**
  - `navbar.spec.ts`: set `LINKS` to `["Rooms", "Services", "Re-Treat Bar", "Dining", "Banquet", "Contact"]`. In the
    button and link names, replace `Weddings & events` with `Banquet`. That includes the overview link regex
    `/^Banquet/`.
  - `booking-ways.spec.ts`: the same button-name replacement.
  - `pages.spec.ts`: add a test:

```ts
test("the menu's Re-Treat Bar and Services links land on their sections", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/rooms");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Re-Treat Bar" }).click();
  await expect(page).toHaveURL(/\/dining#bar$/);
  const bar = page.getByRole("heading", { level: 2, name: "Re-Treat Bar" });
  await expect(bar).toBeInViewport();
  expect((await bar.boundingBox())!.y).toBeGreaterThan(64); // below the sticky header
  await expect(page.locator("#bar")).toContainText("2:00 pm – 11:00 pm");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Services" }).click();
  await expect(page).toHaveURL(/\/#services$/);
  await expect(page.getByRole("heading", { level: 2, name: "Services" })).toBeInViewport();
});
```

  If the bar's 64 px threshold or the navigation's accessible name differs, read `HeaderBar.tsx` and use what the
  existing navbar tests use.
- [ ] **Step 2: Run** `npx playwright test e2e/navbar.spec.ts e2e/pages.spec.ts`. Expected: FAIL on the link texts
  and the new test.
- [ ] **Step 3: Implement** the files listed above.
- [ ] **Step 4: Run** `npx playwright test e2e/navbar.spec.ts e2e/pages.spec.ts e2e/booking-ways.spec.ts`, then
  `npm test`. Expected: PASS. The fold and fit tests at 1101 and 1280 px must pass without loosening their
  assertions. If they fail, tighten the link spacing or fold earlier in `HeaderBar`, never the test.
- [ ] **Step 5: Commit** with the message "Menu: Rooms, Services, Re-Treat Bar, Dining, Banquet, Contact, with a bar
  section on /dining".

### Task 3: Halls Trisul and Tarang

**Files:**
- Modify: `src/lib/config.ts:144-180` (`DEFAULT_HALLS`): name/slug `Trisul`/`trisul` and `Tarang`/`tarang`.
  Descriptions: "Trisul, our larger hall on the fourth floor, for weddings, receptions and large gatherings of up to
  300 guests." and "Tarang, a smaller hall on the lower level, for receptions, meetings and family functions of up to
  150 guests." Everything else stays.
- Modify: `data/db.json` `halls`: the same names, slugs and descriptions.
- Modify: `src/components/admin/collections.tsx:327,335` (placeholders `Trisul`, `trisul`),
  `src/components/RequestReceipt.tsx:35` (comment example)
- Test: `tests/reservation.test.mjs` (new test), `e2e/celebrations.spec.ts`, `e2e/navbar.spec.ts`,
  `e2e/booking-ways.spec.ts`, `e2e/pages.spec.ts`, `e2e/staff-tools.spec.ts`

**Interfaces:**
- Produces: hall pages `/celebrations/halls/trisul` and `/celebrations/halls/tarang`. Request choices read
  `Banquet hall - Trisul` and `Banquet hall - Tarang`.

Unit tests that build their own fake halls ("Fourth-floor banquet hall" in a fake store) are arbitrary data. Leave
them alone.

- [ ] **Step 1: Write the failing test.**

```js
test("the built-in halls are the hotel's Trisul (300) and Tarang (150), and data/db.json agrees", () => {
  const config = load("src/lib/config.ts", {}, {});
  const seeded = JSON.parse(readFileSync("data/db.json", "utf8"));
  for (const halls of [config.DEFAULT_HALLS, seeded.halls])
    assert.deepEqual(
      halls.map(h => [h.id, h.name, h.slug, h.capacity]),
      [
        ["hall-fourth-floor", "Trisul", "trisul", "Up to 300 guests"],
        ["hall-lower-level", "Tarang", "tarang", "Up to 150 guests"],
      ],
    );
});
```

  Use the file-reading helper the test file already imports, if it differs from `readFileSync`. In the e2e specs,
  replace `Fourth-floor banquet hall` with `Trisul`, `Lower-level banquet hall` with `Tarang`, `fourth-floor-hall`
  with `trisul` and `lower-level-hall` with `tarang`. Wherever a spec matched a partial name, check the new
  exact-name match still finds one element.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL on the new test.
- [ ] **Step 3: Implement** the config, `data/db.json`, the placeholders and the comment.
- [ ] **Step 4: Run** `npm test` and `npx playwright test e2e/celebrations.spec.ts e2e/staff-tools.spec.ts e2e/navbar.spec.ts e2e/booking-ways.spec.ts`.
  Expected: PASS.
- [ ] **Step 5: Commit** with the message "Name the halls Trisul (300 guests) and Tarang (150 guests)".

### Task 4: Room rates, Premium, and the hotel's photos

**Files:**
- Create (outside the repo, in a scratch folder): `make-photos.py`
- Create: the nine files in `public/images/` from the table below
- Modify: `src/lib/config.ts`: the rooms (`:45-101`), `PHOTOS` (`:112-124`), `GALLERY_IMAGES` (`:226`), and the
  tariff-card comments
- Modify: `data/db.json` `config.rooms`: the same room changes
- Modify: `src/lib/db.ts:636` (comment only: "Superior Room" is now Premium again)
- Modify: `CLAUDE.md:38` (rates and the Premium/Superior redirect)
- Test: `tests/reservation.test.mjs` (~1228-1246, ~2077), `e2e/pages.spec.ts`, `e2e/book.spec.ts`

**Interfaces:**
- Produces: new `PHOTOS` keys, each `{ src, caption, sample: false }`: `lobby` (replaced), `roomDeluxe`,
  `roomDeluxe2`, `roomPremium`, `roomPremium2`, `roomSuite`, `roomSuiteLounge`, `roomFamily`, `roomTwin`.

**Photos.** The source folder is the hotel's photo folder (kept outside the repo), and the file names start with
`WhatsApp Image 2026-12-14 at `. For each file the script does: `ImageOps.exif_transpose`, the crop if one is
listed, `thumbnail((1600, 1600))`, then save as JPEG with `quality=82, optimize=True, progressive=True` and no EXIF.
Run it with `python -I script.py <src_dir> <dst_dir>`.

| Output | Source suffix | Crop box (l, t, r, b) | Caption |
|---|---|---|---|
| `lobby.jpeg` | `5.18.12 PM.jpeg` | `(780, 0, 1600, 720)`: the lounge only; the reception desk has people at it | Lobby lounge |
| `room-deluxe.jpeg` | `4.51.47 PM (1).jpeg` | none | Deluxe Room |
| `room-deluxe-2.jpeg` | `4.51.47 PM (2).jpeg` | none | Deluxe Room, TV wall and bathroom door |
| `room-premium.jpeg` | `4.54.47 PM (1).jpeg` | `(380, 0, 1600, 720)` | Premium Room with sitting chairs |
| `room-premium-2.jpeg` | `4.54.46 PM.jpeg` | none | Premium Room, bed and TV wall |
| `room-suite.jpeg` | `4.59.43 PM.jpeg` | none | Suite bedroom |
| `room-suite-lounge.jpeg` | `4.59.42 PM.jpeg` | none | Suite sitting area |
| `room-family.jpeg` | `5.00.17 PM.jpeg` | none | Family Room with a double and a single bed |
| `room-twin.jpeg` | `5.14.07 PM.jpeg` | none | Guest room with twin beds |

After the script runs, look at `room-premium.jpeg`. No person may be visible, including in the mirror. If one still
is, widen the crop.

**Rooms** (`config.ts` and `data/db.json` identical):

| id | name | slug / previousSlugs | rate | doubleRate | image | sample | sampleRate |
|---|---|---|---|---|---|---|---|
| deluxe-room | Deluxe Room | deluxe-room / none | ₹4,000/night | "" (config: omit) | /images/room-deluxe.jpeg | false | omit |
| premium-room | Premium Room | premium-room / ["superior-room"] | ₹5,000/night | "" | /images/room-premium.jpeg | false | omit |
| suite | Suite | suite / none | ₹7,500/night | "" | /images/room-suite.jpeg | false | omit |
| family-room | Family Room | family-room / none | ₹6,000/night | "" | /images/room-family.jpeg | false | omit |

Family Room: `text` starts "A double and a single bed, extra floor space and everything a family needs under one
roof." In `inRoom`, `"Twin beds"` becomes `"A double and a single bed"`. Keep the rest of each room's text and
inclusions.

`GALLERY_IMAGES`, in this order: `exterior, frontDesk, lobby, roomDeluxe, roomPremium, roomSuite, roomSuiteLounge,
roomFamily, roomTwin, roomDeluxe2, roomPremium2`. That makes 11 real photos.

- [ ] **Step 1: Update the unit tests.**
  - In the seeded-content test (~1228), replace the `card` block with the expectation below. Delete the "a sample
    rate remains" assertion.

```js
const rates = {
  "Deluxe Room": "₹4,000/night",
  "Premium Room": "₹5,000/night",
  Suite: "₹7,500/night",
  "Family Room": "₹6,000/night",
};
for (const rooms of [config.SITE_CONFIG.rooms, seeded.config.rooms]) {
  assert.deepEqual(rooms.map(r => r.name), Object.keys(rates));
  for (const r of rooms) {
    assert.deepEqual([r.rate, r.doubleRate || ""], [rates[r.name], ""], r.name + " has the hotel's one rate");
    assert.ok(!r.sampleRate && !r.sample, r.name + " has real rates and a real photo");
  }
}
assert.deepEqual(
  config.SITE_CONFIG.rooms.find(r => r.name === "Premium Room").previousSlugs,
  ["superior-room"],
);
```

  - Rename the legacy test at ~2077 to "an older Superior Room gets the inclusions of the built-in room it became
    (Premium Room)". Make the stored room `name: "Superior Room"` and the built-in
    `{ name: "Premium Room", previousSlugs: ["superior-room"], ... }`. Assert `slug === "superior-room"` and the same
    inclusions.
- [ ] **Step 2: Update the e2e tests.**
  - `pages.spec.ts`, room cards test: Deluxe shows `₹4,000` and `per night + GST`, and does not contain "single" or
    "double". `getByText("Representative photo")` has count 0 on `/rooms`. The Family "Sample rate" text has count 0.
  - `pages.spec.ts`, room page test: go to `/rooms/premium-room`. Title `Premium Room in Sarnath, Varanasi | Hotel
    Ganga Imperial`. Photo `src` matches `/room-premium/`. Add `await page.goto("/rooms/superior-room")`, then
    `toHaveURL(/\/rooms\/premium-room$/)`.
  - `pages.spec.ts`, home test: replace the `#gallery` count-0 assertion (and its comment) with
    `await expect(page.locator("#gallery img")).toHaveCount(11)` and
    `await expect(page.locator("#gallery")).not.toContainText("Representative photo")`. If the gallery renders
    thumbnails twice (for example a lightbox), count what one rendering shows.
  - `book.spec.ts`, estimate test: rename it to "a room's one rate is charged whatever the party size". It goes to
    `/book?room=superior-room` (the old link). Premium Room is checked. `.room-choices` contains `₹5,000`. After the
    dates: `₹5,000 × 1 × 3 nights`. With 1 guest, still `₹5,000 × 1 × 3 nights`. With Rooms 2 and guests 3:
    `₹5,000 × 2 × 3 nights` and `₹30,000`. Then switch to Family Room: `₹6,000 × 2 × 3 nights`.
  - `book.spec.ts`, disclosure test: rename it to "room photos are the hotel's own, and a representative hall photo
    is still labelled". `/book?room=family-room`: the slip's `.slip-photo` has no "Representative photo" and no
    "Room illustration". The "Room pictures are representative." note has count 0. Then
    `/book?type=banquet&hall=trisul`: the slip shows "Representative photo".
- [ ] **Step 3: Run** `npm test`. Expected: FAIL on the rates test.
- [ ] **Step 4: Write and run the photo script.** Check the nine outputs exist, each at most 1600 px on its long side
  and under 400 KB. View `room-premium.jpeg`.
- [ ] **Step 5: Implement** the rooms, `PHOTOS`, `GALLERY_IMAGES`, `data/db.json`, the comments and `CLAUDE.md`.
- [ ] **Step 6: Run** `npm test` and `npx playwright test e2e/pages.spec.ts e2e/book.spec.ts`. Expected: PASS.
- [ ] **Step 7: Commit** with the message "One rate per room as the hotel set it, Premium Room again, and the hotel's
  own room and lobby photos". Stage `public/images/room-*.jpeg` and `public/images/lobby.jpeg` explicitly.

### Task 5: Travel partner strip

**Files:**
- Create: `src/components/PartnerStrip.tsx`: a server component, default export `PartnerStrip()`, no props
- Modify: `src/app/page.tsx`: render `<PartnerStrip />` between `<Hero … />` and `<Offers … />`
- Test: `e2e/pages.spec.ts` (the home page test)

Markup: an `aside` with `aria-label="Our travel partner"`, inside a `Container`. It holds one line of text: `Our
travel partner:` in the small muted label style, then `Atlas Tour & Travels` in the heading font, then `, since
1983`. It is a slim band with `py-6`, using the site's existing band and line tokens. Copy a neighbouring section's
token classes; no new colours. It has no link and no button.

- [ ] **Step 1: Write the failing e2e assertions** in the home page test:

```ts
const partner = page.getByRole("complementary", { name: "Our travel partner" });
await expect(partner).toContainText("Atlas Tour & Travels");
await expect(partner).toContainText("since 1983");
await expect(partner.getByRole("link")).toHaveCount(0);
const heroBottom = await page.locator("#home").evaluate(el => el.getBoundingClientRect().bottom + window.scrollY);
const partnerTop = await partner.evaluate(el => el.getBoundingClientRect().top + window.scrollY);
expect(partnerTop).toBeGreaterThanOrEqual(heroBottom - 1);
```

  Use the hero's real id if it isn't `home` (see `Hero.tsx`).
- [ ] **Step 2: Run** `npx playwright test e2e/pages.spec.ts`. Expected: FAIL (no complementary region).
- [ ] **Step 3: Implement** `PartnerStrip` and place it.
- [ ] **Step 4: Run** `npx playwright test e2e/pages.spec.ts`. Expected: PASS. Look at it at 390 px and 1280 px in
  light and dark themes. The line wraps cleanly on phones.
- [ ] **Step 5: Commit** with the message "Show Atlas Tour & Travels as the hotel's travel partner under the hero".

### Task 6: Full check and review

- [ ] **Step 1: Run** `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build` and
  `npm run test:e2e`. Expected: all pass. Fix and re-run anything that doesn't. If `format:check` fails, run
  `npm run format` and commit the result.
- [ ] **Step 2: Run** `git grep -nE "Re-Treat restaurant|Weddings (&|&amp;|and) events|Superior Room|Fourth-floor banquet|Lower-level banquet" -- src e2e CLAUDE.md data`.
  Expected: matches only in comments that explain a past name, or in unit-test fake data.
- [ ] **Step 3: Whole-branch review** of the five commits against the spec and the Review Focus list. Fix what it
  finds, then re-run Step 1.
