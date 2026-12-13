# Top navbar with shadcn/ui Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the guest site's top navbar as a full-width bar with shadcn Navigation Menu dropdowns (Rooms, Weddings & events), a shadcn Sheet phone menu and shadcn Buttons.

**Architecture:**
- `Header.tsx` becomes an async server component. It loads a small menu (visible rooms, active halls) and renders the client `HeaderBar.tsx`, so server callers stay unchanged.
- The two client callers (`error.tsx`, `/book`) render `HeaderBar` directly. `error.tsx` has no data and gets no dropdowns.
- Styling is Tailwind v4 utilities over the shared setup committed by the other session (`src/app/app.css`). The old header CSS is deleted.

**Tech Stack:** Next.js 16.4, React 19.3, Tailwind v4 (no preflight, site CSS in the `legacy` layer), shadcn/ui new-york (`radix-ui`), Playwright, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-13-navbar-shadcn-design.md`

## Global Constraints

- Work in `D:/Clinet_Projects/hotel-ganga-imperial/.claude/worktrees/redesign` (branch `feat/redesign`). Another session shares this tree. **Commit by explicit path only. Never use `git add -A` or `git add .`.**
- Start only after the other session's "setup committed" message. Don't touch the shared setup files (`app.css`, `globals.css` tokens, `layout.tsx`, `components.json`, `utils.ts`, `ui/button.tsx` and the other `ui/*` it added).
- Use the system's breakpoints only: `xs` 361, `sm` 601, `md` 901, `lg` 1101. The header folds at `max-md` (≤900).
- `--header-h` is 72 px, and 64 px at ≤900. The phone header must be ≤64 px tall.
- The bar is full width: no `.wrap`. Its padding is `px-gutter` (20–40 px).
- Rates read "from ₹5,000", with the note "Indicative, per night, plus GST. The hotel confirms every request." Never promise availability, confirmation or a discount.
- No room thumbnails (all room photos are samples). The only picture is the real facade, `PHOTOS.exterior` from `src/lib/config.ts`.
- The logo is a stand-in brass "GI" monogram (`aria-hidden`). The link's accessible name stays exactly "Hotel Ganga Imperial, home".
- Keep the `site-header` class on `<header>` (print rules in `globals.css` and `book.css` hide it) and the `is-scrolled` class once `scrollY > 8`.
- 44 px minimum targets. Animations get `motion-reduce:animate-none` / `motion-reduce:transition-none`.
- Before calling it done: `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:e2e`.

## Review Focus

1. **Storage can't be read while a page renders.** The page still renders, and Rooms and Weddings & events become plain links. Covered by the Task 1 test `getHeaderMenu returns null when storage fails`, and by the Task 2 fallback.
2. **Staff hide every room, or deactivate every hall.** That item becomes a plain link, never an empty dropdown. Covered by the Task 1 test and the Task 2 rule "empty list → plain link".
3. **The phone menu is open and the window widens past 900 px** (tablet rotation). The Sheet closes and the page scrolls again. Covered by the Task 3 e2e test `the menu closes when the window grows past 900px`.
4. **A keyboard user opens a dropdown.** Esc closes it, and focus returns to its trigger. Covered by the Task 2 e2e test `a dropdown closes with Escape and gives focus back`.
5. **Long names, or more rooms than four** (staff can add rooms). The dropdown wraps without spilling off screen at 1101 px. Covered by the Task 4 manual screenshot check with a temporary long name in a scratch db file (`HOTEL_DB_FILE`).

---

### Task 1: Header menu data

**Files:**
- Modify: `src/lib/navigation.ts` (add the types)
- Create: `src/lib/navigation-data.ts`
- Test: `tests/reservation.test.mjs` (append)

**Interfaces:**
- Produces, in `navigation.ts`:
  - `type MenuRoom = { name: string; slug: string; fromRate: string; sampleRate: boolean }`
  - `type MenuHall = { name: string; slug: string; capacity: string }`
  - `type HeaderMenu = { rooms: MenuRoom[]; halls: MenuHall[] }`
- Produces, in `navigation-data.ts`:
  - `headerMenu(rooms: Room[], halls: Hall[]): HeaderMenu`
  - `getHeaderMenu(): Promise<HeaderMenu | null>`, wrapped in React `cache()`

- [ ] **Step 1: Write the failing tests** (append to `tests/reservation.test.mjs`)

```js
const loadNavData = (db, log = silentLog) =>
  load("src/lib/navigation-data.ts", { "@/lib/db": db, "@/lib/log": log, react: { cache: fn => fn } });

test("the header menu lists visible rooms and active halls in order, without empty facts", () => {
  const { headerMenu } = loadNavData({});
  const menu = headerMenu(
    [
      { name: "Deluxe Room", slug: "deluxe-room", rate: "₹5,000/night", sampleRate: false, hidden: false },
      { name: "Hidden", slug: "hidden", rate: "₹1/night", hidden: true },
      { name: "Family Room", slug: "family-room", rate: "₹5,500 / night", sampleRate: true },
      { name: "No Rate", slug: "no-rate", rate: "" },
    ],
    [
      { name: "Fourth-floor banquet hall", slug: "fourth-floor-hall", capacity: "Up to 300 guests", active: true },
      { name: "Closed", slug: "closed", capacity: "", active: false },
      { name: "Lower-level banquet hall", slug: "lower-level-hall", capacity: "", active: true },
    ],
  );
  assert.deepEqual(menu.rooms, [
    { name: "Deluxe Room", slug: "deluxe-room", fromRate: "₹5,000", sampleRate: false },
    { name: "Family Room", slug: "family-room", fromRate: "₹5,500", sampleRate: true },
    { name: "No Rate", slug: "no-rate", fromRate: "", sampleRate: false },
  ]);
  assert.deepEqual(menu.halls, [
    { name: "Fourth-floor banquet hall", slug: "fourth-floor-hall", capacity: "Up to 300 guests" },
    { name: "Lower-level banquet hall", slug: "lower-level-hall", capacity: "" },
  ]);
});

test("getHeaderMenu returns null when storage fails, and logs it", async () => {
  const logged = [];
  const { getHeaderMenu } = loadNavData(
    { getRooms: async () => Promise.reject(new Error("down")), getHalls: async () => [] },
    { logError: event => logged.push(event), logWarning: () => {} },
  );
  assert.equal(await getHeaderMenu(), null);
  assert.deepEqual(logged, ["header.menu_failed"]);
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `node --test --test-name-pattern="header menu|getHeaderMenu" tests/reservation.test.mjs`
Expected: FAIL (ENOENT for `src/lib/navigation-data.ts`).

- [ ] **Step 3: Implement**
  - Add the three types to `navigation.ts`.
  - Write `navigation-data.ts`, which imports only `react` (`cache`), `@/lib/db` (`getRooms`, `getHalls`), `@/lib/log` (`logError`) and types.
  - `fromRate` is the rate with a trailing `/night` removed (`/\s*\/\s*night$/i`) and trimmed.
  - Keep the halls in the order `getHalls()` returns them.
  - `getHeaderMenu` catches any error, calls `logError("header.menu_failed", error)` and returns `null`.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `node --test --test-name-pattern="header menu|getHeaderMenu" tests/reservation.test.mjs`
Expected: PASS, 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/navigation.ts src/lib/navigation-data.ts tests/reservation.test.mjs
git commit -m "Load the navbar's rooms and halls once on the server, and fall back to plain links when storage fails"
```

---

### Task 2: Desktop and tablet bar with dropdowns

**Files:**
- Add (shadcn CLI): `src/components/ui/navigation-menu.tsx`. Run `npx shadcn@latest add navigation-menu sheet`, and answer **No** to any overwrite prompt (never overwrite `button.tsx`). The Sheet is used in Task 3.
- Create: `src/components/HeaderBar.tsx` (client), `src/components/BrandMark.tsx`
- Modify: `src/components/Header.tsx` (becomes the async server wrapper), `src/components/ThemeToggle.tsx` (only the header uses it: restyle with `Button` variant `ghost`, size `icon`)
- Modify: `src/app/site.css`. Delete section 1's header, wordmark and `.icon-btn` rules, the header lines in the ≤1100 block (`.header-nav`, `.header-phone`, `.header-tools…`, `.menu-btn`), the header lines in the ≤900 block (`.header-cta`, `.header-tools > a.icon-btn`), and `.wordmark span` in the ≤360 block. **Keep** `--header-h` and everything not about the header.
- Test: `e2e/navbar.spec.ts`

**Interfaces:**
- Consumes: `HeaderMenu`, `MenuRoom`, `MenuHall`, `NAV_LINKS`, `ROOM_REQUEST` (`navigation.ts`); `getHeaderMenu()` (Task 1); `Button` from `@/components/ui/button` (variants `cta`, `ghost`; sizes `default`, `icon`).
- Produces:
  - `default function HeaderBar(props: { reserve?: ReserveAction | null; menu?: HeaderMenu | null })`, with `reserve` defaulting to `ROOM_REQUEST` and `menu` to `null`
  - `default async function Header(props: { reserve?: ReserveAction | null })`
  - `default function BrandMark()`

- [ ] **Step 1: Write the failing e2e tests** (replace the top of `navbar.spec.ts`; keep the reservation-button and `/book` tests as they are)

```ts
const LINKS = ["Rooms", "Dining", "Weddings & events", "Contact"];
const menu = (page: Page) => page.getByRole("banner").getByRole("navigation", { name: "Main" });
// Top-level items only: dropdown panels aren't in the page while closed.
const items = (page: Page) => menu(page).locator("li").filter({ has: page.locator(":scope > a, :scope > button") });

test("every guest page shows the same navbar", async ({ page }) => {
  for (const path of [/* same 13 paths as today */]) {
    await page.goto(path);
    await expect(items(page)).toHaveText(LINKS);
  }
});

test("the bar runs edge to edge: brand far left, request button far right, links centred", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const brand = (await page.getByRole("link", { name: "Hotel Ganga Imperial, home" }).boundingBox())!;
  const cta = (await page.getByRole("banner").getByRole("link", { name: "Request a stay", exact: true }).boundingBox())!;
  const nav = (await menu(page).boundingBox())!;
  expect(brand.x).toBeLessThanOrEqual(40);
  expect(cta.x + cta.width).toBeGreaterThanOrEqual(1440 - 40 - 1);
  expect(Math.abs(nav.x + nav.width / 2 - 720)).toBeLessThanOrEqual(4);
});

test("the Rooms dropdown lists each room with its rate, and all rooms", async ({ page }) => {
  await page.goto("/");
  await menu(page).getByRole("button", { name: "Rooms" }).click();
  await expect(menu(page).getByRole("link", { name: /All rooms & rates/ })).toHaveAttribute("href", "/rooms");
  const deluxe = menu(page).getByRole("link", { name: /Deluxe Room/ });
  await expect(deluxe).toHaveAttribute("href", "/rooms/deluxe-room");
  await expect(deluxe).toContainText("from ₹5,000");
  await expect(menu(page)).toContainText("Indicative, per night, plus GST. The hotel confirms every request.");
});

test("the Weddings & events dropdown lists the halls, packages and the overview", async ({ page }) => {
  await page.goto("/");
  await menu(page).getByRole("button", { name: "Weddings & events" }).click();
  const hall = menu(page).getByRole("link", { name: /Fourth-floor banquet hall/ });
  await expect(hall).toHaveAttribute("href", "/celebrations/halls/fourth-floor-hall");
  await expect(hall).toContainText("Up to 300 guests");
  await expect(menu(page).getByRole("link", { name: /packages/i })).toHaveAttribute("href", "/celebrations/packages");
  await expect(menu(page).getByRole("link", { name: /^Weddings & events/ })).toHaveAttribute("href", "/celebrations");
});

test("a dropdown closes with Escape and gives focus back", async ({ page }) => {
  await page.goto("/");
  const trigger = menu(page).getByRole("button", { name: "Rooms" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu(page).getByRole("link", { name: /All rooms & rates/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page).getByRole("link", { name: /All rooms & rates/ })).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("the links mark the current section, and the number is one tap away", async ({ page }) => {
  await page.goto("/celebrations/packages");
  await expect(menu(page).getByRole("button", { name: "Weddings & events" })).toHaveAttribute("aria-current", "page");
  await expect(menu(page).getByRole("link", { name: "Dining" })).not.toHaveAttribute("aria-current", /.*/);
  await expect(page.getByRole("banner").getByRole("link", { name: /\+91 96218 50293/ })).toHaveAttribute(
    "href",
    "tel:+919621850293",
  );
});

test.describe("on a tablet", () => {
  test.use({ viewport: { width: 1024, height: 800 } });
  test("the links stay in the bar, with no Menu button", async ({ page }) => {
    await page.goto("/rooms");
    await expect(items(page)).toHaveText(LINKS);
    await expect(items(page).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
  });
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx playwright test e2e/navbar.spec.ts`
Expected: the new tests FAIL (no "Rooms" button, tablet shows Menu, brand at x≈120). The reservation-button and `/book` tests pass.

- [ ] **Step 3: Implement `Header`, `HeaderBar` and `BrandMark`**
  - `Header`: `return <HeaderBar reserve={reserve} menu={await getHeaderMenu()} />`. It keeps the old default (`reserve = ROOM_REQUEST`).
  - `HeaderBar` markup:
    - `<header className="site-header night …">`, sticky at `top-0`, `z-(--z-header)`, `bg-night`, height `h-header`.
    - The inner grid is `grid-cols-[1fr_auto_1fr]` with `px-gutter`, no `.wrap`.
    - Left: the brand link (`BrandMark` + "Hotel" small brass caps + "Ganga Imperial" in `font-heading`). Its `aria-label` is "Hotel Ganga Imperial, home", with a space kept between the words.
    - Centre: `NavigationMenu` with `aria-label="Main"`. The `viewport` stays inside the header, so the panels inherit `.night`.
    - Right (`justify-self-end`):
      - the phone link: a "Reservations" label above `c.phone`; below `lg` it shows only its icon, with the accessible name "Call +91 …"
      - WhatsApp, a ghost icon button. It keeps `NewTabNote`, `target="_blank"` and `rel="noreferrer"`.
      - `ThemeToggle`
      - a 1px `bg-night-line` divider
      - the `Button` variant `cta` with `asChild` and a `Link` to `reserve.href`. There is no button when `reserve` is null.
    - Below `md`, hide the nav, the phone, WhatsApp and the CTA (the phone bar takes over), and show the Menu button (Task 3).
  - Dropdowns:
    - **Rooms** is a `NavigationMenuTrigger` only when `menu?.rooms.length`; otherwise it's a plain `Link` to `/rooms`. The same goes for **Weddings & events** with `menu?.halls.length` and `/celebrations`.
    - The Rooms panel, about 640 px wide:
      - left, a featured card: `next/image` of `PHOTOS.exterior` (`sizes="240px"`) under a night gradient, with "All rooms & rates" and the line "Compare the facts and rates of every room type." It links to `/rooms`.
      - right, one row per room: its name, plus a "Sample rate" badge when `sampleRate`. On the right of the row, "from {fromRate}" in tabular Mulish, or nothing when `fromRate` is empty.
      - footer: "Indicative, per night, plus GST. The hotel confirms every request."
    - The Weddings panel:
      - a featured card, "Weddings & events" / "Banquet halls and packages for weddings, receptions and family functions." It links to `/celebrations`.
      - hall rows, each a name plus its capacity (left out when empty)
      - a final row, "Celebration packages", linking to `/celebrations/packages`
  - Current section: the existing `current(href)` rule. It sets `aria-current="page"` on the trigger or link, shown as a brass underline.
  - Links and triggers: `text-sm font-semibold text-night-ink`, `min-h-11`. A brass underline grows from the centre on hover (`after:` pseudo, `scale-x-0 → scale-x-100`, `motion-reduce:transition-none`).
  - `is-scrolled`: keep the existing scroll listener. Scrolled adds `shadow-lg` and an inset hairline.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `npx playwright test e2e/navbar.spec.ts`
Expected: PASS for every test outside `on a phone` (Task 3 rewrites those).

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/navigation-menu.tsx src/components/ui/sheet.tsx src/components/HeaderBar.tsx src/components/BrandMark.tsx src/components/Header.tsx src/components/ThemeToggle.tsx src/app/site.css e2e/navbar.spec.ts
git commit -m "Rebuild the navbar full width with shadcn: Rooms and Weddings & events dropdowns, centred links, contact on the right"
```

---

### Task 3: Phone menu as a shadcn Sheet

**Files:**
- Modify: `src/components/HeaderBar.tsx`, and `src/app/site.css` (delete the leftover `.site-menu*` and `.theme-btn-labelled` rules)
- Test: `e2e/navbar.spec.ts` (the `on a phone` block)

**Interfaces:**
- Consumes: `Sheet`, `SheetTrigger`, `SheetContent`, `SheetTitle` from `@/components/ui/sheet`; `HeaderBar` props from Task 2.

- [ ] **Step 1: Write the failing tests** (replace the `the menu opens full screen…` test, and keep the other phone tests)

```ts
test("the menu slides in, keeps focus inside, locks the page and closes with Escape", async ({ page }) => {
  await page.goto("/rooms");
  const open = page.getByRole("button", { name: "Menu" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Menu" });
  const panel = dialog.getByRole("navigation", { name: "Main menu" });
  await expect(panel.locator(":scope > ul > li > a")).toHaveText([...LINKS, "Policies & FAQs"]);
  await expect(panel.getByRole("link", { name: "Rooms", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(panel.getByRole("link", { name: "Deluxe Room" })).toHaveAttribute("href", "/rooms/deluxe-room");
  await expect(dialog.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+919621850293");
  for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
  expect(await dialog.evaluate(d => d.contains(document.activeElement))).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test("the menu closes when the window grows past 900px", async ({ page }) => {
  await page.goto("/rooms");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await page.setViewportSize({ width: 1200, height: 844 });
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx playwright test e2e/navbar.spec.ts -g "on a phone"`
Expected: FAIL (no dialog role).

- [ ] **Step 3: Implement the Sheet in `HeaderBar`**
  - The trigger is `Button` variant `outline`, `md:hidden`. It shows "Menu" with a lines icon. The accessible name stays "Menu" when open (the Sheet has its own close button).
  - `SheetContent`:
    - `side="right"`, with `className="night"` (it is portalled)
    - `w-full sm:max-w-[420px]`, with `env(safe-area-inset-bottom)` bottom padding
    - `SheetTitle` "Menu", visually hidden (`sr-only`)
  - Content:
    - `<nav aria-label="Main menu"><ul>`: the four `NAV_LINKS` in `font-heading text-2xl`, then "Policies & FAQs" (`/guest-information`). Under Rooms, a nested `<ul>` of the room names (`text-sm`, to `/rooms/<slug>`) when `menu?.rooms.length`.
    - Then: the CTA (`Button` `cta`, full width), "Call {phone}" (`outline`), "WhatsApp" (`outline`, new tab) and `ThemeToggle withLabel`.
  - Every link closes the Sheet (`onClick={() => setOpen(false)}`). Keep the `resize` listener: it closes at `innerWidth > 900`.
  - Delete the old hand-made focus trap and scroll lock: Radix provides both.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `npx playwright test e2e/navbar.spec.ts`
Expected: PASS, the whole file, including `the condensed header is no taller than 64px…`.

- [ ] **Step 5: Commit**

```bash
git add src/components/HeaderBar.tsx src/app/site.css e2e/navbar.spec.ts
git commit -m "Open the phone menu in a shadcn Sheet with the room links under Rooms"
```

---

### Task 4: Client callers, docs and full verification

**Files:**
- Modify: `src/app/error.tsx` (`Header` → `HeaderBar`, no menu)
- Modify, owned by the other session and agreed: **message it just before**, then change only these lines:
  - `src/app/book/page.tsx`: also `await getHeaderMenu()` and pass `menu`
  - `src/app/book/BookingRequest.tsx`: a new optional `menu?: HeaderMenu | null` prop, and `<HeaderBar reserve={null} menu={menu} />`
- Modify: `CLAUDE.md` (header description only)

- [ ] **Step 1: Message the other session** that the `/book` header lines are about to change. Make the change and commit those two files alone:

```bash
git add src/app/book/page.tsx src/app/book/BookingRequest.tsx
git commit -m "Give the /book navbar the same dropdowns"
```

Then tell the other session the commit is in.

- [ ] **Step 2: Switch `error.tsx` to `HeaderBar`** and commit it with the CLAUDE.md edit. The CLAUDE.md change, in "Rendering" / client components: the header is `Header.tsx`, a server component that loads `getHeaderMenu()` and renders the client `HeaderBar` (dropdowns from lg, links inline down to 901 px, a Sheet at ≤900 px).

```bash
git add src/app/error.tsx CLAUDE.md
git commit -m "Keep the navbar on the error page, and describe the new header in CLAUDE.md"
```

- [ ] **Step 3: Visual check.**
  - Restart the dev server on 3210, then screenshot `/`, `/rooms` and `/book` at 1440, 1024 and 390 px, plus each dropdown open and the Sheet open. Use the scratchpad script `shot.mjs`.
  - Compare against the `before/` shots: below the header, nothing should move.
  - Run once with a scratch `HOTEL_DB_FILE` that has a 40-character room name and six rooms. The dropdown must wrap inside the screen at 1101 px.

- [ ] **Step 4: Run every check.**

Run: `npm run lint && npx tsc --noEmit && npm run format:check && npm test && npm run build && npm run test:e2e`
Expected: all pass. Write down the first-load JS of `/` from the build output, against the 150 KB budget (it was 158 KB before).
