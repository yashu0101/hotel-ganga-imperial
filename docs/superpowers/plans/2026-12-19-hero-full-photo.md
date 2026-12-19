# Home hero "one full-screen photo" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the home page's collage walk with one full-screen night-facade photo, the welcome on its darkened
left, a restyled dates panel (with a Rooms field) at its foot, under the navbar's new clear `overlay` mode, with a
CSS entrance and parallax.

**Architecture:** `Hero` stays a server component; `StayBar` stays the one client piece (a GET form to `/book`). The
section pulls itself up under the sticky header by `--header-top-h`; the photo layer is placed so it covers the
welcome on phones and the whole section from 901px. All motion is CSS in `motion.css` (sections 3 and 6), reusing
`m-enter*`, `.m-dusk`, `.m-parallax`.

**Tech Stack:** Next.js 16.4 (app router), React 19.3, Tailwind CSS v4 (site tokens in `src/app/app.css`), shadcn
components, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-19-hero-full-photo-design.md` (read it with this plan). The navbar it sits
under: `docs/superpowers/specs/2026-12-19-navbar-ivory-design.md` and `docs/superpowers/plans/2026-12-19-navbar-ivory.md`
(built by another session).

## Global Constraints

- Next.js 16.4 / React 19.3: read the relevant guide in `node_modules/next/dist/docs/` before using a framework API.
- No new dependency (no Framer Motion, no image or colour library).
- Copy, exactly: small line "Varanasi, Uttar Pradesh"; h1 "A warm welcome in Sarnath" (two lines: "A warm welcome" /
  "in Sarnath"); lede built from data as today (`.hero-lede`); links "Explore our rooms" → `/rooms` and "Plan a
  banquet" → `/banquet`; panel button "See rates". Sentence case in the source, capitals only through CSS. Never
  "book", "booking", "availability".
- One filled button per view: "See rates" (`data-reserve-cta`) is the hero's only filled button.
- Motion: only transform, opacity, clip-path, filter, colour, shadow animate; movement gated on
  `prefers-reduced-motion: no-preference`, hover on `(hover: hover)`; nothing loops; everything visible without
  JavaScript and in print. The photo never animates opacity (it is the first paint).
- Contrast over the photo: 4.5:1 for every text, 3:1 for the two heading lines.
- Site tokens only (colours, Fraunces + Mulish, radii 2px/4px), plus the one new display size `text-6xl`.
- Photo: `PHOTOS.exterior` only (`/images/image-43.jpeg`, 1020×850), with today's alt text "Hotel Ganga Imperial at
  night, its name lit in brass letters above the entrance".
- Header tokens (from the navbar's Task 2): `--header-top-h` = 88px above 900px, 64px at ≤900px (Tailwind spacing
  `header-top`: `-mt-header-top`, `pt-header-top`) is the pull-up; `--header-h` (72px / 64px) is the scrolled
  height, never used by the hero.
- Work only in the worktree `.claude/worktrees/hero-photo`; never `git switch` or commit in the main folder.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Done means: `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`,
  `npm run test:e2e` all pass.

## Review Focus

1. A short laptop window (1366×657), a 150% browser font, or a phone held sideways (844×390): the welcome never
   slides under the navbar, never runs into the panel, and never spills off the photo. → Task 2, test 3.
2. Text over the brightest part of the photo (the lit sign, lamps) at 1280, 1920 and 390px wide: every line stays
   readable (AA). → Task 2, test 4.
3. JavaScript off or failing: the welcome shows and the panel still sends the guest to `/book` with their choices.
   → Task 1, test 3; Task 2, test 6.
4. A keyboard user tabs through the hero: the links and fields take focus in order and the focus ring stays visible
   over the dark photo. → Task 2, test 5.
5. Dark theme: the panel (a dark card in that theme) still stands apart from the dark photo behind it. → Task 1,
   test 4.

---

## Before Task 1: the worktree

The hero needs the navbar's `overlay` prop and `--header-top-h`, which land in the navbar session's Task 2 commit on
`feat/navbar-ivory`. Start only after that session says Task 2 is committed.

- [ ] **Step 1: Create the worktree from the navbar branch** (from the main folder; this does not switch it)

Run: `git worktree add .claude/worktrees/hero-photo -b feat/hero-photo feat/navbar-ivory`
Expected: "Preparing worktree (new branch 'feat/hero-photo')".

- [ ] **Step 2: Install and confirm the base**

Run in the worktree: `npm ci`, then `grep -n "header-top-h" src/app/globals.css` and
`grep -n "overlay" src/components/layout/Header.tsx`.
Expected: both found. If `overlay` is missing, stop and ask the navbar session.

- [ ] **Step 3: Commit the spec and this plan**

Copy `docs/superpowers/specs/2026-12-19-hero-full-photo-design.md` and this plan from the main folder into the
worktree, add one line at the top of `docs/superpowers/specs/2026-12-15-hero-collage-walk-design.md`:
`> Replaced on 19 December 2026 by 2026-12-19-hero-full-photo-design.md.`

```bash
git add docs/superpowers/specs/2026-12-19-hero-full-photo-design.md docs/superpowers/plans/2026-12-19-hero-full-photo.md docs/superpowers/specs/2026-12-15-hero-collage-walk-design.md
git commit -m "Design and plan the full-photo home hero"
```

---

### Task 1: The dates panel: Rooms field, icons, the new look

**Files:**
- Modify: `src/components/home/StayBar.tsx`
- Modify: `src/components/ui/icon.tsx` (three icons)
- Test: `e2e/pages.spec.ts` (the dates bar test at about line 136, plus new tests after it)

**Interfaces:**
- Consumes: `text-bronze` / `--bronze` (navbar Task 2), `Icon` from `@/components/ui/icon`.
- Produces: `StayBar({ className }: { className?: string })` (unchanged signature). The form keeps
  `aria-label="Your dates"`, `action="/book"`, `method="get"`. Labelled controls "Check-in" (`name="checkin"`),
  "Check-out" (`name="checkout"`), "Guests" (`name="guests"`, 1–20, default 2), new "Rooms" (`name="rooms"`,
  `id="stay-rooms"`, 1–10, default 1). Button "See rates" with `data-reserve-cta` and an `arrow-right` icon. New icon
  names `"calendar"`, `"guests"`, `"bed"`.

- [ ] **Step 1: Write the failing tests** in `e2e/pages.spec.ts`

Change the existing test's expected URL, and add three tests after it:

```ts
test("the dates bar opens the request form with the dates and guests filled in", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("form", { name: "Your dates" });
  await bar.getByLabel("Guests").selectOption("3");
  await bar.getByRole("button", { name: "See rates" }).click();
  await expect(page).toHaveURL(/\/book\?checkin=&checkout=&guests=3&rooms=1$/);
});

test("the dates bar asks how many rooms, from 1 to 10, and passes it on", async ({ page }) => {
  await page.goto("/");
  const rooms = page.getByRole("form", { name: "Your dates" }).getByLabel("Rooms");
  await expect(rooms.locator("option")).toHaveText(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  await expect(rooms).toHaveValue("1");
  await rooms.selectOption("2");
  await page.getByRole("button", { name: "See rates" }).click();
  await expect(page).toHaveURL(/&guests=2&rooms=2$/);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the dates bar still sends the guest to the request form with their choices", async ({ page }) => {
    await page.goto("/");
    const bar = page.getByRole("form", { name: "Your dates" });
    await bar.getByLabel("Rooms").selectOption("3");
    await bar.getByRole("button", { name: "See rates" }).click();
    await expect(page).toHaveURL(/\/book\?checkin=&checkout=&guests=2&rooms=3$/);
  });
});

test("in the dark theme the dates panel keeps a visible edge", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const edge = await page
    .getByRole("form", { name: "Your dates" })
    .evaluate(el => getComputedStyle(el).borderTopColor);
  expect(edge).not.toBe("rgba(0, 0, 0, 0)");
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm run test:e2e -- e2e/pages.spec.ts -g "dates bar|dates panel"`
Expected: FAIL (no "Rooms" control; URL without `&rooms=`; the dark edge test may pass or fail depending on today's
brass border, which is fine).

- [ ] **Step 3: Add `calendar`, `guests` and `bed` to `PATHS` in `icon.tsx`**

24px grid, stroke-only, in the style of the existing icons (a calendar page with two rings; two people, head and
shoulders; a bed seen from the side with a pillow).

- [ ] **Step 4: Rebuild `StayBar.tsx`'s form**

- Keep all behaviour: `hotelToday()` after hydration, check-in `min`/`max`, check-out suggested one night later,
  `MAX_DAYS_AHEAD`/`MAX_NIGHTS`, GET to `/book`, nothing required.
- Add the Rooms native `<select>` after Guests (options 1–10, `defaultValue="1"`).
- Each field: a `grid grid-cols-[auto_1fr]` cell with the icon spanning two rows (`text-bronze dark:text-brass`,
  `aria-hidden` via `Icon`), the `Label` above in `text-xs font-bold uppercase tracking-[0.14em]
  text-muted-foreground`, the native control below with no border or background of its own (`border-0 bg-transparent
  p-0 h-auto shadow-none`, `text-base font-semibold`), keeping a visible `focus-visible` outline. Field hover:
  `hover:bg-accent/60` (colour only).
- The form: `bg-card` surface, `rounded-md` (4px), `border border-border` (the dark-theme edge), a soft deep shadow
  (`shadow-[0_30px_70px_-28px_rgb(11_17_32/0.75),0_2px_6px_rgb(11_17_32/0.12)]`), no brass top edge.
- Layout: below 601px check-in and check-out a full row each, Guests and Rooms sharing a row, the button full width;
  601–900px check-in | check-out, Guests | Rooms, button full width; from 901px (`md:`) one row (`md:flex
  md:items-center`), 1px separators between fields (`md:border-l border-border` on fields 2–4), the button last.
- Button: `variant="cta"`, label "See rates" followed by `<Icon name="arrow-right" position="end"
  className="m-nudge" />`, `group` on the button, `data-reserve-cta` kept.
- Update the doc comment to describe the four fields and the layout.

- [ ] **Step 5: Run the tests to see them pass**

Run: `npm run test:e2e -- e2e/pages.spec.ts -g "dates bar|dates panel"`
Expected: PASS (4 tests). Also run `npm run test:e2e -- e2e/navbar.spec.ts -g "stand in"`: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/home/StayBar.tsx src/components/ui/icon.tsx e2e/pages.spec.ts
git commit -m "Dates panel: a Rooms field, icons and separators on an ivory card"
```

---

### Task 2: The hero: one photo, the welcome on the left, the panel at the foot

**Files:**
- Modify (rewrite): `src/components/home/Hero.tsx`
- Modify: `src/app/(website)/page.tsx` (`<Header overlay />`, `Hero` props)
- Modify: `src/app/app.css` (delete the `walk` custom variant, lines ~43–52; add `--text-6xl`)
- Modify: `src/app/motion.css` (delete section 6's hero rules and `hero-*` keyframes, lines ~299–559; keep the
  section heading and the Rooms/Offers rules after them)
- Test: `e2e/pages.spec.ts` (delete the walk's tests and `walkTo`/`OPEN`, lines ~151–322; add the tests below)

**Interfaces:**
- Consumes: `Header({ reserve, overlay }: { reserve?: ReserveAction | null; overlay?: boolean })` (navbar Task 2);
  `StayBar` (Task 1); `Container` from `@/components/ui/section`; `Button`; `Icon`.
- Produces (hooks Task 3 and the tests rely on):
  - `Hero({ rooms, hallCount }: { rooms: Room[]; hallCount: number })` (the `times` prop is removed).
  - `section.hero[aria-labelledby="hero-title"]`, pulled up with `-mt-header-top`.
  - `.hero-welcome`: the `night bg-transparent` block holding the photo layer and the welcome; `relative md:static`.
  - `.hero-photo`: the photo layer (`absolute inset-0`, `overflow-hidden`, `print:hidden`) with a `.hero-parallax`
    wrapper (`absolute inset-0`) around the `Image`, then the shade.
  - `.hero-line`: each of the h1's two masks (`block overflow-hidden`); the text in an inner `span`.
  - `.hero-lede` (unchanged), `.hero-actions` (the two links), `.hero-panel` (the panel's block).
  - `--text-6xl: clamp(2.875rem, 1.4rem + 4.6vw, 5.5rem)` with `--text-6xl--line-height: 1.02` in app.css `@theme`.

- [ ] **Step 1: Write the failing tests** in `e2e/pages.spec.ts`, replacing the walk's tests

Keep `hero` and `boxOf`. Delete `walkTo`, `OPEN`, and the tests "with reduced motion the hero is still…", "printing
the home page prints the hero still…", "the hero walks…", "on ${device}, each stop of the hero walk…", "tabbing to the
hero's dates bar…", "on a short laptop window…", "with a larger browser font…", "on phones the hero's welcome comes
first…". In the home page test, change the comment "that waits for the walk's room stop and /rooms" to "that waits
for the Rooms section and /rooms". Add:

```ts
const NIGHT_INK = "rgb(239, 232, 220)";

test("the hero opens on the hotel's night photo, the welcome on its left and the dates panel at its foot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  // The photo starts at the very top, under the navbar, and fills the first screen.
  expect((await boxOf(page, ":scope")).y).toBe(0);
  const photo = await boxOf(page, ".hero-photo");
  expect(photo.width).toBeGreaterThanOrEqual(1280);
  expect(photo.height).toBeGreaterThanOrEqual(800);
  await expect(hero(page).getByRole("img", { name: /^Hotel Ganga Imperial at night/ })).toBeVisible();
  // The navbar lies over it, clear, in night ink (the home page's overlay mode).
  await expect(page.locator("header.site-header a[href='/']").first()).toHaveCSS("color", NIGHT_INK);
  // The welcome: left of centre, below the navbar.
  await expect(hero(page).getByText("Varanasi, Uttar Pradesh", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A warm welcome in Sarnath");
  await expect(page.locator(".hero-lede")).toHaveText(HERO_LEDE);
  const heading = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  expect(heading.x + heading.width / 2).toBeLessThan(640);
  expect(heading.y).toBeGreaterThanOrEqual(88);
  await expect(hero(page).getByRole("link", { name: "Explore our rooms" })).toHaveAttribute("href", "/rooms");
  await expect(hero(page).getByRole("link", { name: "Plan a banquet" })).toHaveAttribute("href", "/banquet");
  // The panel: fully on the first screen, below the welcome, sharing its left edge.
  const form = page.getByRole("form", { name: "Your dates" });
  await expect(form).toBeInViewport({ ratio: 1 });
  const panel = (await form.boundingBox())!;
  expect(panel.y).toBeGreaterThan(heading.y + heading.height);
  expect(Math.abs(panel.x - heading.x)).toBeLessThanOrEqual(2);
  // The collage and the walk are gone.
  await expect(hero(page).locator("figcaption")).toHaveCount(0);
  await expect(hero(page).getByRole("link", { name: "Compare our rooms" })).toHaveCount(0);
});

test("on a phone the photo fills the screen above the phone bar and the dates panel follows it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const welcome = await boxOf(page, ".hero-welcome");
  const bar = (await page.getByRole("navigation", { name: "Contact us" }).boundingBox())!.height;
  expect(welcome.y).toBe(0);
  expect(Math.abs(welcome.height - (844 - bar))).toBeLessThanOrEqual(2);
  expect(Math.abs((await boxOf(page, ".hero-photo")).height - welcome.height)).toBeLessThanOrEqual(1);
  const actions = await boxOf(page, ".hero-actions");
  expect(actions.y + actions.height).toBeLessThanOrEqual(welcome.y + welcome.height);
  const form = (await page.getByRole("form", { name: "Your dates" }).boundingBox())!;
  expect(form.y).toBeGreaterThanOrEqual(welcome.y + welcome.height);
});

// Short windows, a large browser font, a phone held sideways (the plan's Review Focus 1).
for (const [name, viewport, font] of [
  ["a short laptop window", { width: 1366, height: 657 }, ""],
  ["a 150% browser font", { width: 1024, height: 768 }, "150%"],
  ["a phone held sideways", { width: 844, height: 390 }, ""],
] as const) {
  test(`on ${name} the welcome never slides under the navbar or into the dates panel`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    if (font) await page.addStyleTag({ content: `html { font-size: ${font} }` });
    const top = parseFloat(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--header-top-h")),
    );
    const place = (await hero(page).getByText("Varanasi, Uttar Pradesh", { exact: true }).boundingBox())!;
    expect(place.y).toBeGreaterThanOrEqual(top);
    const actions = await boxOf(page, ".hero-actions");
    const form = (await page.getByRole("form", { name: "Your dates" }).boundingBox())!;
    expect(actions.y + actions.height).toBeLessThanOrEqual(form.y);
    // The light text never leaves the photo.
    const photo = await boxOf(page, ".hero-photo");
    expect(actions.y + actions.height).toBeLessThanOrEqual(photo.y + photo.height);
  });
}
```

The contrast test (Review Focus 2). Its helper decodes a screenshot in a blank page (outside the site's CSP) and
returns the 95th-percentile relative luminance behind a box, with the welcome's text and borders made transparent:

```ts
type Box = { x: number; y: number; width: number; height: number };
const luminance = ([r, g, b]: number[]) => {
  const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
async function backgroundLuminance(page: Page, box: Box): Promise<number> {
  const png = await page.screenshot({ clip: box });
  const scratch = await page.context().newPage();
  const levels = await scratch.evaluate(async bytes => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    return Array.from(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data);
  }, Array.from(png));
  await scratch.close();
  const values: number[] = [];
  for (let i = 0; i < levels.length; i += 4) values.push(luminance(levels.slice(i, i + 3)));
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length * 0.95)];
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
  { width: 390, height: 844 },
]) {
  test(`at ${viewport.width}px every text over the photo keeps AA contrast`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(hero(page).getByRole("img", { name: /^Hotel Ganga Imperial at night/ })).toHaveJSProperty("complete", true);
    const parts = [
      [hero(page).getByText("Varanasi, Uttar Pradesh", { exact: true }), 4.5],
      [hero(page).locator(".hero-line > span").nth(0), 3],
      [hero(page).locator(".hero-line > span").nth(1), 3],
      [page.locator(".hero-lede"), 4.5],
      [hero(page).getByRole("link", { name: "Explore our rooms" }), 4.5],
      [hero(page).getByRole("link", { name: "Plan a banquet" }), 4.5],
    ] as const;
    const measured = [];
    for (const [part, min] of parts) {
      // Any CSS colour (rgb, oklab, color-mix…) to sRGB bytes, through a 1px canvas.
      const rgb = await part.evaluate(el => {
        const ctx = new OffscreenCanvas(1, 1).getContext("2d")!;
        ctx.fillStyle = getComputedStyle(el).color;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
      });
      measured.push({ box: (await part.boundingBox())!, text: luminance(rgb), min });
    }
    await page.addStyleTag({
      content: ".hero-welcome * { color: transparent !important; border-color: transparent !important; }",
    });
    for (const { box, text, min } of measured) {
      const background = await backgroundLuminance(page, box);
      expect((text + 0.05) / (background + 0.05)).toBeGreaterThanOrEqual(min);
    }
  });
}

test("keyboard focus moves from the welcome's links to the dates panel and stays visible over the photo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const explore = hero(page).getByRole("link", { name: "Explore our rooms" });
  for (let i = 0; i < 30 && !(await explore.evaluate(el => el === document.activeElement)); i++)
    await page.keyboard.press("Tab");
  await expect(explore).toBeFocused();
  await expect(explore).not.toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  await expect(hero(page).getByRole("link", { name: "Plan a banquet" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("form", { name: "Your dates" }).getByLabel("Check-in")).toBeFocused();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the hero shows the welcome and the dates panel", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".hero-lede")).toBeVisible();
    await expect(page.getByRole("form", { name: "Your dates" })).toBeVisible();
  });
});

test("printing the home page prints the welcome in dark ink, without the photo", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  await page.goto("/");
  await expect(hero(page).locator(".hero-photo")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(hero(page).locator(".hero-line > span").nth(1)).toHaveCSS("color", "rgb(122, 92, 44)");
  expect((await boxOf(page, ":scope")).height).toBeLessThan(page.viewportSize()!.height * 2);
});
```

(Put the second `test.describe("without JavaScript")` test inside the describe Task 1 created rather than a second
describe of the same name.)

- [ ] **Step 2: Run them to see them fail**

Run: `npm run test:e2e -- e2e/pages.spec.ts -g "hero|contrast|keyboard focus|without JavaScript|printing"`
Expected: FAIL (no `.hero-photo`, the welcome beside prints, header not over the photo).

- [ ] **Step 3: Add the display size** to app.css `@theme`, beside `--text-5xl`: `--text-6xl: clamp(2.875rem, 1.4rem
  + 4.6vw, 5.5rem);` and `--text-6xl--line-height: 1.02;`. Delete the `walk` custom variant and its comment.

- [ ] **Step 4: Delete the walk's CSS** in motion.css section 6: every `.hero-*` rule, the `@container hero` and
  `(width >= 901px) and (orientation: landscape)` blocks, the walk's `@supports` block and the `hero-*` keyframes.
  Replace the section's opening comment with one line: `/* Hero (Hero.tsx): see section 3's .m-dusk and
  .m-enter-line; its own rules follow. */` (Task 3 adds them).

- [ ] **Step 5: Rewrite `Hero.tsx`**

Keep `COUNTS`, `listed` and the `offer` lede (rooms count, the restaurant's full name, halls). Remove `fromPrice`,
`Print`, the facts, the lobby and room texts, and the imports they used. Structure:

```
section.hero  relative isolate -mt-header-top flex flex-col md:min-h-[max(100svh,640px)]
  div.hero-welcome  night bg-transparent relative md:static flex flex-col justify-end
                    min-h-[calc(100svh-var(--bar-h))] pt-header-top pb-8
                    md:min-h-0 md:flex-1 md:justify-center md:pb-10
                    print:[--text:#000] print:[--muted:#333] print:min-h-0
    div.hero-photo  absolute inset-0 -z-1 overflow-hidden bg-night-deep print:hidden
      div.hero-parallax  absolute inset-0
        Image  PHOTOS.exterior, fill, sizes="100vw", preload, loading="eager", object-cover object-[50%_55%]
      div (aria-hidden)  the shade
    Container
      div  max-w-[740px]
        p  small line: <span aria-hidden="true">✦</span> <span>Varanasi, Uttar Pradesh</span>
        h1#hero-title  <span.hero-line><span>A warm welcome</span></span>{" "}<span.hero-line><span …>in Sarnath</span></span>
        p.hero-lede
        div.hero-actions  the two links
  div.hero-panel  relative bg-background py-6 md:bg-transparent md:pt-0 md:pb-10
    Container  <StayBar />
```

Values:
- Small line: `text-xs font-bold uppercase tracking-[0.26em] text-brass`, the ✦ before it.
- h1: `font-heading text-6xl font-light tracking-[-0.02em] text-foreground`. Each `.hero-line`: `block overflow-hidden
  pb-[0.1em] -mb-[0.1em] px-[0.06em] -mx-[0.06em]` (room for descenders and the italic's overhang). The second
  line's span: `italic text-[color-mix(in_oklab,var(--brass)_72%,white)] print:text-bronze`.
- Lede: `mt-6 mb-8 max-w-[540px] text-lg leading-normal text-foreground` (solid night ink: no alpha over a photo).
- `.hero-actions`: `flex flex-wrap items-center gap-x-5 gap-y-2 max-md:flex-col max-md:items-stretch`.
  "Explore our rooms": `Button asChild variant="outline"` with `group border-current text-foreground
  hover:bg-foreground hover:text-night text-xs font-bold uppercase tracking-[0.18em] min-h-13 px-6`, ending in
  `<Icon name="arrow-right" position="end" className="m-nudge" />`. "Plan a banquet": `Button asChild
  variant="link"` with `group text-foreground text-xs font-bold uppercase tracking-[0.18em]`, same icon.
- Shade (decorative), from 901px: `linear-gradient(90deg, rgb(11 17 32/.93) 0%, rgb(11 17 32/.8) 36%, rgb(11 17
  32/.3) 62%, transparent 82%)`, over `linear-gradient(0deg, rgb(11 17 32/.75), transparent 38%)` and
  `linear-gradient(180deg, rgb(11 17 32/.55), transparent 22%)`. Below 901px: `linear-gradient(0deg, rgb(11 17
  32/.94) 0%, rgb(11 17 32/.72) 42%, rgb(11 17 32/.15) 68%, rgb(11 17 32/.5) 100%)`. Darken stops if the contrast test
  fails; never lighten below these.
- Update the component's doc comment (what it shows, the two layouts, the photo-layer trick: the photo layer's
  containing block is `.hero-welcome` on phones and the section from 901px).

- [ ] **Step 6: Update the home page**: `<Header overlay />`, and `<Hero rooms={rooms} hallCount={halls.length} />`
  (no `times`). Update the comment above it if it mentions the walk.

- [ ] **Step 7: Run the tests to see them pass**

Run: `npm run test:e2e -- e2e/pages.spec.ts e2e/navbar.spec.ts`
Expected: PASS. If a contrast case fails, darken the shade's stops (Step 5) and rerun.

- [ ] **Step 8: Type check and lint**

Run: `npx tsc --noEmit` and `npm run lint`. Expected: no errors (no unused imports left in `Hero.tsx`).

- [ ] **Step 9: Commit**

```bash
git add src/components/home/Hero.tsx "src/app/(website)/page.tsx" src/app/app.css src/app/motion.css e2e/pages.spec.ts
git commit -m "Home hero: one full-screen night photo, the welcome on its left, the dates panel at its foot"
```

---

### Task 3: The entrance, the parallax and the scroll cue

**Files:**
- Modify: `src/app/motion.css` (section 3: `.m-dusk`, new `.m-enter-line`; section 6: the cue; section 12: keyframes;
  the index comment)
- Modify: `src/components/home/Hero.tsx` (entrance classes, the parallax wrapper's class, the cue)
- Test: `e2e/pages.spec.ts`

**Interfaces:**
- Consumes (Task 2): `.hero-photo`, `.hero-parallax`, `.hero-line > span`, `.hero-lede`, `.hero-actions`,
  `.hero-panel`; `StayBar`'s `className` (Task 1).
- Produces: `.m-enter-line` (a line rising inside its mask, timed by `--enter-i`/`--enter-delay` like `.m-enter`);
  `.m-dusk` now scale 1.12 → 1 and brightness 0.45 → 1 over 2500ms; `.hero-cue` / `.hero-cue-line`.

- [ ] **Step 1: Write the failing tests**

```ts
const heroAnimations = (page: Page) =>
  page.evaluate(() => {
    const section = document.querySelector('section[aria-labelledby="hero-title"]')!;
    return document
      .getAnimations()
      .filter(a => a.effect instanceof KeyframeEffect && section.contains(a.effect.target as Node))
      .map(a => ({
        time: a.timeline === document.timeline,
        state: a.playState,
        iterations: (a.effect as KeyframeEffect).getComputedTiming().iterations,
      }));
  });

test("the hero's entrance plays once and settles, with nothing looping", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const running = (await heroAnimations(page)).filter(a => a.time);
  expect(running.length).toBeGreaterThan(0);
  expect(running.every(a => a.iterations !== Infinity)).toBe(true);
  await page.waitForTimeout(3000);
  expect((await heroAnimations(page)).filter(a => a.time).every(a => a.state === "finished")).toBe(true);
  for (const part of [".hero-line > span", ".hero-lede", ".hero-actions > *", "form"])
    await expect(hero(page).locator(part).first()).toHaveCSS("opacity", "1");
});

test("with reduced motion every part of the hero shows at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect((await heroAnimations(page)).filter(a => a.time && a.state === "running")).toHaveLength(0);
  await expect(hero(page).locator(".hero-line > span").nth(1)).toHaveCSS("transform", "none");
});

test("scrolling moves the photo more slowly than the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const shift = () =>
    page.locator(".hero-parallax").evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42);
  const before = await shift();
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
  expect(await shift()).toBeGreaterThan(before);
});

test("the scroll cue shows only on wide screens, hidden from assistive technology", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const cue = hero(page).locator(".hero-cue");
  await expect(cue).toBeVisible();
  await expect(cue).toHaveAttribute("aria-hidden", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(cue).toBeHidden();
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm run test:e2e -- e2e/pages.spec.ts -g "entrance|reduced motion every|more slowly|scroll cue"`
Expected: FAIL (no line entrance, no parallax on `.hero-parallax`, no `.hero-cue`).

- [ ] **Step 3: motion.css**

- Section 3, inside the `no-preference` block: `.m-enter-line` with `animation: m-line 1100ms var(--m-ease)
  calc(var(--enter-delay, 0ms) + var(--enter-i, 0) * 100ms) backwards;`. Change `.m-dusk` to `2500ms`.
- Section 12: `@keyframes m-line { from { transform: translate3d(0, 105%, 0); } }`; `m-dusk`'s `from` becomes
  `filter: brightness(0.45) saturate(0.75); transform: scale(1.12);`; `@keyframes m-draw-down { from { transform:
  scaleY(0); } }`.
- Section 6: `.hero-cue-line { transform-origin: top center; }` and, inside `no-preference`, `.hero-cue-line {
  animation: m-draw-down 1000ms var(--m-ease) 1200ms backwards; }`.
- Index comment: section 3 lists `.m-enter*` (now including `.m-enter-line`) and `.m-dusk`; the line about the
  hero's photograph stays true.

- [ ] **Step 4: Hero.tsx classes and the cue**

- Photo `Image`: `m-dusk`. Its wrapper `.hero-parallax`: add `m-parallax`.
- Small line `m-enter-fade [--enter-i:0]`; first line's inner span `m-enter-line [--enter-i:1]`; second
  `m-enter-line [--enter-i:1] [--enter-delay:120ms]`; lede `m-enter [--enter-i:3.5]`; the two links `m-enter
  [--enter-i:4.5]` and `[--enter-i:5.5]`; the panel through `StayBar`'s `className`: `<StayBar className="m-enter
  [--enter-i:6.5] [--m-rise:30px]" />`.
- The cue, inside `.hero-panel`'s `Container` (make it `relative`): `<p aria-hidden="true" className="hero-cue
  pointer-events-none absolute right-gutter bottom-[calc(100%+1.5rem)] hidden flex-col items-center gap-2.5 text-xs
  font-bold uppercase tracking-[0.3em] text-night-ink/75 [writing-mode:vertical-rl] md:flex print:hidden">Scroll<span
  className="hero-cue-line h-14 w-px bg-linear-to-b from-night-ink/80 to-transparent" /></p>`.

- [ ] **Step 5: Run the tests to see them pass**

Run: `npm run test:e2e -- e2e/pages.spec.ts`
Expected: PASS (all of Task 2's tests still pass too).

- [ ] **Step 6: Commit**

```bash
git add src/app/motion.css src/components/home/Hero.tsx e2e/pages.spec.ts
git commit -m "Home hero: the entrance line by line, the photo's dusk and parallax, a scroll cue that draws once"
```

---

### Task 4: Docs, the navbar's final state, and the whole suite

**Files:**
- Modify: `CLAUDE.md` (the Motion paragraph's hero sentences)
- Rebase: `feat/hero-photo` onto the navbar's finished `feat/navbar-ivory`

**Interfaces:**
- Consumes: everything above; the navbar session's last commit (its Task 3 edits `CLAUDE.md`, `motion.css` block 9,
  `e2e/navbar.spec.ts`, and `e2e/pages.spec.ts`'s theme-choice test).

- [ ] **Step 1: Rewrite the hero sentences in CLAUDE.md's Motion paragraph**

Replace from "The home hero (`Hero.tsx`, 15 December 2026)" to "…with the dates bar after the photos." with:

```
The home hero (`Hero.tsx`, 19 December 2026) is one full-screen photo of the night facade, pulled up under the navbar (`-mt-header-top`; the home page passes `Header overlay`, so the bar is clear with night ink at the top), the welcome on its darkened left and the dates panel (`StayBar`: dates, guests, rooms) at its foot; on phones the photo fills the screen above the phone bar and the panel follows. Its entrance is CSS: `.m-dusk` on the photo, `.m-enter-line` for the heading's two lines (each in an `overflow-hidden` mask), `.m-enter` for the rest; `.m-parallax` on the photo's wrapper; a scroll cue that draws once from 901px.
```

Also add `.m-enter-line` to the sentence "Page-load entrances (hero, `PageIntro`) are CSS only: `.m-enter*` …" only if
the wording there needs it (it says `.m-enter*`, which covers it).

- [ ] **Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "CLAUDE.md: describe the full-photo home hero"
```

- [ ] **Step 3: Rebase onto the navbar's finished branch** (after the navbar session says its last task is
  committed)

Run: `git rebase feat/navbar-ivory`
Expected conflicts, if any, in `CLAUDE.md` (keep both sessions' passages), `src/app/motion.css` (keep block 9 from
the navbar, section 3/6/12 from here) and `e2e/pages.spec.ts` (keep the navbar's theme-choice changes and footer
switch test, and this work's hero tests).

- [ ] **Step 4: Run the whole suite**

Run: `npm run lint && npx tsc --noEmit && npm run format:check && npm test && npm run build && npm run test:e2e`
Expected: every step passes. Fix and commit anything that doesn't (`npm run format` for formatting).

- [ ] **Step 5: Look at it**

Screenshot `/` at 1280×800, 1920×1080 and 390×844, in the light and dark themes, at the top and scrolled 300px, and
compare with the mockup the user picked (photo, welcome, panel, the navbar clear then ivory). Fix what differs from
the spec.

- [ ] **Step 6: Hand over** with superpowers:finishing-a-development-branch. Push or open the pull request (stacked
  on the navbar's) only when the user asks.
