# Navbar "ivory, as in the brief" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the guest site's navbar into a clear-at-the-top, ivory-on-scroll editorial bar that shrinks from 88px to 72px without moving the page, with a full-screen menu, keeping the hotel's name, links and request wording.

**Architecture:** `HeaderBar.tsx` keeps its shadcn Navigation Menu (dropdowns) and Sheet (menu dialog). The header becomes an 88px box in the page's flow with two transformed layers inside: a background surface that fades in and moves up 16px, and a 72px row that sits 8px low at the top and rises when scrolled. All motion is CSS (Tailwind classes plus `motion.css` block 9); no new dependency.

**Tech Stack:** Next.js 16.4, React 19.3, Tailwind CSS v4 (`src/app/app.css` tokens), shadcn/Radix (`navigation-menu`, `sheet`, `button`), Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-19-navbar-ivory-design.md` (read it first; this plan argues from it).

## Global Constraints

- The hotel's name, link order (Rooms, Services, Dining, Banquet, Contact) and the page's request label (`reserve.label`: "Request a stay", "Plan your banquet", …) stay. Never "Book your stay".
- The site's colours and fonts (Fraunces `font-heading`, Mulish body); sizes from the type scale (`text-xs` 13px, `text-base` 17px, `text-lg` 21px, `text-xl` 27px). The tagline (10px) is the one exception.
- Brass is never text on a light surface. The tagline is bronze `#7a5c2c` on light, brass in the dark theme.
- Animate only transform/translate, opacity, clip-path, filter, colour, shadow, background-size. Never height, padding or position.
- Movement is gated on `prefers-reduced-motion: no-preference` (Tailwind `motion-safe:` / `motion-reduce:transition-none`, or a `motion.css` media block).
- `--header-h` stays 72px above 900px and 64px at ≤900px (the scrolled height). New `--header-top-h` is 88px above 900px and 64px at ≤900px.
- Keep the class names `site-header` (print rule, e2e) and `is-scrolled` (e2e), and the scroll threshold `window.scrollY > 8`.
- Links fold into the menu at the same container width as today: `76rem` on the bar.
- WCAG AA: contrast, a visible focus state on every control, 44px targets, the wordmark's accessible name contains its visible words in order.
- Before calling it done: `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:e2e`.
- Commit messages follow the repo's style (one plain sentence, capitalised, no prefix) and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A link to a section (`/#services`) lands with its heading below the visible 72px bar, not under it. Test in Task 2.
2. A dropdown opened after scrolling hangs from the visible bar's edge (y ≈ 72), not 8–16px off. Test in Task 2.
3. The dropdown panels follow the page's theme while their two lead cards stay night (light text on dark). Test in Task 2.
4. With reduced motion the full-screen menu appears and disappears with no animation, and Radix doesn't wait for one to end. Test in Task 3.
5. Moving through the bar with the keyboard shows a focus outline and the underline on the focused link. Test in Task 2.

---

### Task 1: The light/dark switch in the footer

**Files:**
- Modify: `src/components/layout/Footer.tsx` (the bottom-line `Container` near the end, ~line 220)
- Test: `e2e/pages.spec.ts` (the "stores nothing in the browser" test, ~line 57; add one test after "the footer promises a reply…")

**Interfaces:**
- Consumes: `ThemeToggle` from `src/components/layout/ThemeToggle.tsx` (`{ withLabel?: boolean; className?: string }`; `withLabel` renders an outline button with the label "Use dark theme" / "Use light theme").
- Produces: every page with a footer has a labelled theme switch in the footer's bottom line. Task 2 relies on this when it takes the switch out of the bar.

- [ ] **Step 1: Make a worktree, and commit the spec and this plan in it**

Other sessions work in the main folder at the same time, so never `git switch` there. Work in a worktree beside the
others in `.claude/worktrees/`:

```bash
git worktree add .claude/worktrees/navbar-ivory -b feat/navbar-ivory refactor/folder-structure
cp docs/superpowers/specs/2026-12-19-navbar-ivory-design.md .claude/worktrees/navbar-ivory/docs/superpowers/specs/
cp docs/superpowers/plans/2026-12-19-navbar-ivory.md .claude/worktrees/navbar-ivory/docs/superpowers/plans/
cd .claude/worktrees/navbar-ivory && npm ci
git add docs/superpowers/specs/2026-12-19-navbar-ivory-design.md docs/superpowers/plans/2026-12-19-navbar-ivory.md
git commit -m "Add the design and plan for the ivory navbar"
```

Every later command runs in that worktree. Then remove the two untracked copies from the main folder, so they don't get committed twice. Leave the main folder's other changes alone.

- [ ] **Step 2: Write the failing test**

In `e2e/pages.spec.ts`, add:

```ts
test("the footer carries the light/dark switch", async ({ page }) => {
  await page.goto("/rooms");
  const html = page.locator("html");
  const before = (await html.getAttribute("data-theme"))!;
  await page
    .getByRole("contentinfo")
    .getByRole("button", { name: /Use (dark|light) theme/ })
    .click();
  await expect(html).not.toHaveAttribute("data-theme", before);
});
```

And change "a guest's visit stores nothing in the browser until they choose a theme" so it ends on a page with a footer and clicks the footer's switch: visit `["/book", "/rooms", "/"]`, then click `page.getByRole("contentinfo").getByRole("button", { name: /Use (dark|light) theme/ })`. The assertions stay the same.

- [ ] **Step 3: Run it to make sure it fails**

Run: `npm run test:e2e -- e2e/pages.spec.ts -g "light/dark switch|stores nothing"`
Expected: both FAIL (no button in `contentinfo`).

- [ ] **Step 4: Add `<ThemeToggle withLabel className="w-auto" />` as the last item of the footer's bottom line**

It sits after the rates note in that flex row (`justify-between flex-wrap`), so on narrow screens it wraps under the small print. The footer is `.night`, so the outline button already has its night hover.

- [ ] **Step 5: Run the tests to make sure they pass**

Run: `npm run test:e2e -- e2e/pages.spec.ts -g "light/dark switch|stores nothing"`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/layout/Footer.tsx e2e/pages.spec.ts
git commit -m "Put the light/dark switch in the footer"
```

---

### Task 2: The wide bar: clear to ivory, the shrink, the new look

**Files:**
- Modify: `src/app/globals.css` (`:root` tokens near `--header-h`, line ~73), `src/app/site.css` (section 3, the ≤900px block), `src/app/app.css` (`@theme inline`: the spacing map near `--spacing-header`, and the colour map near `--color-brass`)
- Modify: `src/components/layout/HeaderBar.tsx` (the `HeaderBar` component, `TOP_LINK`, `RoomsPanel`, `BanquetPanel`)
- Modify: `src/components/ui/navigation-menu.tsx` (`navigationMenuTriggerStyle` only; `HeaderBar` is its only user)
- Modify: `src/components/layout/Header.tsx` (passes `overlay` through)
- Modify: `src/app/motion.css` (block 9's heading comment: drop `BrandMark`)
- Delete: `src/components/layout/BrandMark.tsx` (its only user is `HeaderBar`)
- Test: `e2e/navbar.spec.ts`

**Interfaces:**
- Consumes: `NAV_LINKS`, `ROOM_REQUEST`, `HeaderMenu` (`src/lib/navigation.ts`); `HOTEL_TAGLINE` (`src/lib/config.ts`); `Icon` (`src/components/ui/icon.tsx`, `name="arrow-right"`, `position="end"`).
- Produces for Task 3:
  - `--header-top-h` (CSS variable) and the Tailwind spacing `header-top` (`h-header-top`).
  - The colour `bronze` (`text-bronze`), the token `--bronze: #7a5c2c`.
  - `REQUEST_LINK: string` in `HeaderBar.tsx`: the outlined capitals button's classes (Task 3 reuses it in the menu's foot, with a brass border).
  - `Wordmark({ compact }: { compact?: boolean })` in `HeaderBar.tsx`: the name and tagline (no link around it). `compact` is the ≤900px size, used in the menu's top row.
  - The menu button in the bar (`SheetTrigger`) is a bare three-line icon button named "Menu". Task 3 styles the panel it opens.
- Produces for the hero branch (`feat/hero-photo`, another session, stacked on this branch after this task's
  commit):
  - `HeaderBar({ reserve, menu, overlay }: { reserve?: ReserveAction | null; menu?: HeaderMenu | null; overlay?: boolean })`.
  - `Header({ reserve, overlay }: { reserve?: ReserveAction | null; overlay?: boolean })`.
  - `--header-top-h`.

  The hero session owns `Hero.tsx`, the home `page.tsx` (where `overlay` is passed) and the overlay's e2e test, so
  this task doesn't touch them.

- [ ] **Step 1: Write the failing tests**

In `e2e/navbar.spec.ts`:

1. Add a helper and replace every `name: "Hotel Ganga Imperial, home"` lookup with it:

```ts
/** The wordmark: its name is the hotel, its tagline, and "home". */
const WORDMARK = /^Hotel Ganga Imperial, Grandeur by the Ganges, home$/;
```

2. "the bar runs edge to edge…": drop the phone box; measure `after` to the request button instead (`const after = cta.x - (nav.x + nav.width);`). Same widths and tolerances.

3. "the links mark the current section, and the number is one tap away": rename to "the links mark the current section with their underline". Drop the number assertion. Add:

(Add `type Locator` to the `@playwright/test` import.)

```ts
const scaleX = (link: Locator) => link.evaluate(el => getComputedStyle(el, "::after").scale.split(" ")[0]);
await expect.poll(() => scaleX(menu(page).getByRole("link", { name: "Dining" }))).toMatch(/^0/);
expect(await scaleX(menu(page).getByRole("button", { name: "Banquet" }))).not.toMatch(/^0/);
```

4. In "on a phone" › the condensed header test, compare words, not punctuation:

```ts
const wordmark = page.getByRole("link", { name: WORDMARK });
const words = (s: string) => s.replace(/,/g, "").replace(/\s+/g, " ").trim();
const shown = words((await wordmark.textContent())!);
const name = words((await wordmark.getAttribute("aria-label"))!);
expect(name).toContain(shown);
```

5. New tests (1440×900 unless noted). `scrollTo(400)` means `page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }))`, then `await expect(page.locator(".site-header")).toHaveClass(/is-scrolled/)`.

```ts
test("the bar is clear at the top, then ivory and 72px once scrolled, and the page never moves", async ({ page }) => {
  // /rooms: header box 88px; .header-surface opacity "0"; record the h1's document top.
  // scrollTo(400): surface opacity polls to "1"; surface bottom (box.y + box.height) polls to 72;
  // header box still 88px; the h1's document top unchanged.
});

test("the scrolled bar leaves the strip under it to the page", async ({ page }) => {
  // /rooms, scrollTo(400), wait for the surface bottom to reach 72. For x in [60, 720, 1380]:
  // document.elementFromPoint(x, 80)?.closest(".site-header") is null.
});

test("the bar holds only the name, the links and the request button", async ({ page }) => {
  // On "/": the banner has no link to tel:, none to wa.me, no "Use dark theme"/"Use light theme" button;
  // the request link's background-color is "rgba(0, 0, 0, 0)" (outlined, not filled).
});

test("a link to a section lands below the visible bar", async ({ page }) => {
  // goto "/#services": poll the first heading in #services; its box.y >= 72.
});

test("opened after scrolling, a dropdown hangs from the visible bar", async ({ page }) => {
  // /rooms, scrollTo(400), click the Rooms trigger: the [data-slot="navigation-menu-viewport"] box.y polls to
  // within 68..80.
});

test("the dropdowns take the page's colours, their lead cards stay night", async ({ page }) => {
  // "/rooms" (not "/": the home page's bar will be night at the top), open Rooms: the "Deluxe Room" row's text colour is "rgb(27, 33, 52)" (light theme ink);
  // the "All rooms and rates" text's colour is "rgb(239, 232, 220)" (night ink).
});

test("moving through the bar by keyboard shows the focus and the underline", async ({ page }) => {
  // "/": focus the wordmark, press Tab: the Rooms trigger is focused, its outline-style is not "none",
  // and its ::after scale (scaleX helper) polls to not /^0/.
});
```

Write each body from its comment.

- [ ] **Step 2: Run them to make sure they fail**

Run: `npm run test:e2e -- e2e/navbar.spec.ts`
Expected: the new and changed tests FAIL (no `.header-surface`, phone number still in the bar, old wordmark name). The rest pass.

- [ ] **Step 3: Add the tokens**

- `globals.css` `:root`: `--header-top-h: 88px;` beside `--header-h: 72px;`, and `--bronze: #7a5c2c;` with the colour tokens.
- `site.css` ≤900px block: `--header-top-h: 64px;` beside `--header-h: 64px;`.
- `app.css` `@theme inline`: `--spacing-header-top: var(--header-top-h);` and `--color-bronze: var(--bronze);`.
- Leave `Hero.tsx` alone: the hero session replaces it and sizes it from `--header-top-h` itself.

- [ ] **Step 4: Restructure the header in `HeaderBar.tsx`**

- `<header>`: `site-header` (+ `is-scrolled`), `sticky top-0 z-(--z-header) h-header-top pointer-events-none text-foreground @container print:hidden`. Drop `night`, `bg-night`, `text-night-ink`, `shadow-lg`, and the brass hairline `<span>` at the bottom.
- First child, `<span aria-hidden="true" className="header-surface …">`: `absolute inset-x-0 top-0 h-header-top`. At the top, `opacity-0`. Scrolled, `opacity-100` and `translate-y-[calc(var(--header-h)-var(--header-top-h))]`. Background `bg-background/96`, or `bg-background/84` with a 14px backdrop blur and 110% backdrop saturate where `supports-[backdrop-filter]` holds. Shadow `0 1px 0 rgb(27 33 52/0.06), 0 12px 30px -22px rgb(16 23 42/0.45)`. Transition `opacity, translate`, `duration-450 ease-(--m-ease) motion-reduce:transition-none`.
- Second child, the row: `relative flex h-header items-center gap-6 px-gutter pointer-events-auto`. At the top, `translate-y-[calc((var(--header-top-h)-var(--header-h))/2)]`; scrolled, `translate-y-0`. Same transition. The row is exactly the visible bar once scrolled, so the strip below gets the page's clicks, and the Navigation Menu's `top-full` viewport hangs from y = 72 (scrolled) or 80 (top, where the bar is clear).
- `overlay` (new prop, default `false`): when `overlay && !scrolled`, the row also gets `night bg-transparent text-foreground`. `.night` re-points the tokens (and sets a background that `bg-transparent` cancels), so every width turns night ink with a brass tagline. Once scrolled, it is the normal state. `Header` gains `overlay?: boolean` and passes it through.

- [ ] **Step 5: The wordmark, the links, the button; remove the rest**

- `Wordmark({ compact }: { compact?: boolean })` renders two lines (`grid gap-[7px] leading-none`):
  - The name: "Ganga Imperial" in `font-heading uppercase tracking-[0.16em]`, `text-lg` (`text-base` when `compact`, and at `max-md:`).
  - The tagline: `HOTEL_TAGLINE` in `text-[0.625rem] font-bold uppercase tracking-[0.34em] text-bronze dark:text-brass`. A brass hairline `before:` pseudo element, 18px wide, leads it. Hidden when `compact` and at `max-sm:`.
  - Put a `{" "}` between the two lines so the text reads with a space.
- The home link wraps `<Wordmark />` with `aria-label={`Hotel Ganga Imperial, ${HOTEL_TAGLINE}, home`}`, `min-h-11`, `no-underline text-foreground`. Delete `BrandMark.tsx` and its import.
- `navigationMenuTriggerStyle` (navigation-menu.tsx) becomes the brief's link, and `TOP_LINK` keeps resetting the shadcn link backgrounds on top of it:
  - Type: `text-xs font-bold uppercase tracking-[0.2em] px-0`.
  - Hover and `focus-visible`: colour `text-brand`, and `dark:text-marigold` in the dark theme. With `motion-safe:`, the link moves `-translate-y-px`.
  - Underline (`after:`): `inset-x-0 bottom-2 h-px bg-current origin-center`, `scale-x-0` at rest. It scales to 100 on hover, `focus-visible`, `aria-[current=page]` and `data-[state=open]`, over 400ms with `--m-ease` (`motion-reduce:` none).
  - Keep `min-h-11` and the chevron.
  - The comment above it describes the new behaviour.
- The links' list: `gap-11` (44px; in rem, so a larger font scales it). Keep the fold at `@max-[76rem]:hidden`. Measured with the mockup's fonts, the wordmark (235px), the links (≈593px at 44px gaps) and the button (221px) fit from about 1,180px, so no gap tightening is needed.
- `REQUEST_LINK` (exported constant, see Interfaces):
  - Shape: `inline-flex min-h-11 items-center gap-3 border border-current px-5.5` with square corners, and `text-xs font-bold uppercase tracking-[0.2em] whitespace-nowrap no-underline`.
  - Hover and `focus-visible`: `bg-foreground text-background border-foreground`, transitioned over 350ms with `--m-ease`.
  - Arrow: `<Icon name="arrow-right" position="end" />`, which moves `translate-x-1` on hover and focus (`motion-safe:`).
  - The bar renders `<Link href={reserve.href} className={cn(REQUEST_LINK, "max-md:hidden")}>`, not `Button variant="cta"`.
- Remove from the bar the tel link, the WhatsApp button, `<ThemeToggle />` and the divider `<span>`. Keep `telHref`, `whatsappHref` and `ThemeToggle` for the menu.
- The menu button (`SheetTrigger`): a plain `button`, `grid size-11 place-items-center text-foreground`, `aria-label="Menu"`, `@min-[76rem]:hidden`. Inside it, one `aria-hidden` span: 22px wide, a 1px line, `bg-current`, `shadow-[0_-6px_0_currentColor,0_6px_0_currentColor]`. The `menuButton` ref stays on it.

- [ ] **Step 6: The dropdown panels**

`RoomsPanel` and `BanquetPanel` keep their contents. The viewport already uses `bg-popover`/`border-border`, which now resolve to the page's theme.
- Add `night` to the Rooms photo card's `NavigationMenuLink` and to the Banquet overview card, so their text stays night ink.
- The "Example rate" badge becomes `border-border text-muted-foreground`.

- [ ] **Step 7: Update `motion.css` block 9's heading comment** to drop `BrandMark` and say the navbar's shrink and colour change are Tailwind transitions in `HeaderBar`.

- [ ] **Step 8: Run the navbar and pages tests**

Run: `npm run test:e2e -- e2e/navbar.spec.ts e2e/pages.spec.ts`
Expected: all PASS, including the hero walk tests in `pages.spec.ts`, which read `--header-h` and must still line up.

- [ ] **Step 9: Lint, types, format**

Run: `npm run lint && npx tsc --noEmit && npm run format:check`
Expected: no errors (run `npm run format` first if needed).

- [ ] **Step 10: Commit**

```bash
git add -A src/app src/components e2e/navbar.spec.ts
git commit -m "Restyle the navbar: clear at the top, ivory once scrolled, the name, the links and one outlined button"
```

---

### Task 3: The full-screen menu, the docs, and the whole suite

**Files:**
- Modify: `src/components/layout/HeaderBar.tsx` (`PhoneMenu`, renamed `SiteMenu`)
- Modify: `src/app/motion.css` (block 9: the panel's wipe; block 12: its keyframes; the index comment at the top lists the new class)
- Modify: `CLAUDE.md` (the navbar passage in Architecture, from "It is a full-width sticky night bar" to the end of that description; the motion paragraph if it names the menu)
- Test: `e2e/navbar.spec.ts` (the "on a phone" and "between 901 and 1215px" tests)

**Interfaces:**
- Consumes from Task 2: `REQUEST_LINK`, `Wordmark({ compact })`, the "Menu" `SheetTrigger`, `--header-top-h`.
- Consumes: `SheetContent` (`side`, `showCloseButton`, `onOpenAutoFocus`), `SheetClose` and `SheetTitle` from `src/components/ui/sheet.tsx`; the `m-menu-item` stagger (`--enter-i`, motion.css block 9).
- Produces: `SiteMenu(props: { menu: HeaderMenu | null; reserve: ReserveAction | null; current: (href: string) => boolean; close: () => void; tel: string; phone: string; whatsapp: string })`, with the same props as today's `PhoneMenu`. `menuCount(n: number, one: string, many: string): string` returns `""` for 0, otherwise `"4 room types"` / `"1 hall"`.

- [ ] **Step 1: Write the failing tests**

In `e2e/navbar.spec.ts`:

1. Rename "the menu slides in, keeps focus inside, locks the page and closes with Escape" to "the full-screen menu opens, keeps focus inside, locks the page and closes with Escape". Then:
   - Delete the `Deluxe Room` assertion.
   - Add that the dialog's box is `{ x: 0, y: 0, width: 390, height: 844 }`.
   - Add that `dialog.getByText(/^\d+ room types?$/)` is visible.
   - Add that `dialog.getByRole("button", { name: /Use (dark|light) theme/ })` is visible.

   Keep everything else: the first link is focused, the Call link, the Tab trap, overflow hidden, Escape closes, focus returns to "Menu".

2. Add to "on a phone":

```ts
test("the menu's close button closes it and gives focus back", async ({ page }) => {
  // /rooms: open "Menu", click dialog button "Close menu": dialog hidden, "Menu" focused.
});

test("with reduced motion the menu opens and closes without animating", async ({ page }) => {
  // emulateMedia({ reducedMotion: "reduce" }), /rooms, open "Menu": the dialog's computed animation-name is "none";
  // Escape: expect(dialog).toBeHidden({ timeout: 100 }).
});
```

3. In "between 901 and 1215px", add one width-specific check after opening the menu at 1024px. The Call link's box.x is greater than the right edge of the `Main menu` navigation's box (two columns).

- [ ] **Step 2: Run them to make sure they fail**

Run: `npm run test:e2e -- e2e/navbar.spec.ts -g "menu|between 901"`
Expected: the changed and new tests FAIL (the panel is 420px wide, there's no count, no "Close menu" button, the layout is one column).

- [ ] **Step 3: Build `SiteMenu`**

- `<SheetContent side="top" showCloseButton={false} aria-describedby={undefined} onOpenAutoFocus={…first link…}>`.
- Classes: `night m-menu-panel inset-0 h-dvh max-h-none w-full gap-0 overflow-y-auto border-0 bg-night px-gutter pb-[calc(2rem+env(safe-area-inset-bottom,0px))]`.
- Above `md:`, the layout is a grid: `md:grid-cols-[minmax(0,560px)_minmax(0,360px)] md:justify-between md:content-start`.
- Top row (spans both columns): `flex h-header-top items-center justify-between`.
  - At the left, `<Wordmark compact />`, `aria-hidden`; the dialog is named by an `sr-only` `<SheetTitle>Menu</SheetTitle>`.
  - At the right, `<SheetClose aria-label="Close menu">`, a `size-11` button showing an ✕ made of two 20px 1px `bg-current` lines rotated ±45°.
- Links (`<nav aria-label="Main menu">`, left column):
  - The five `NAV_LINKS`, then "Policies and FAQs" (`/guest-information`).
  - Each `<li>` is `m-menu-item flex items-center justify-between border-b border-night-line` with `--enter-i`. Its `<a>` is `flex min-h-14 flex-1 items-center font-heading text-xl font-light`, `aria-[current=page]:text-marigold`, with the existing `MENU_LINK_MOTION`.
  - After the Rooms `<a>`, outside it, add a small capitals `<span>` with `menuCount(menu.rooms.length, "room type", "room types")`. After Banquet's, `menuCount(menu.halls.length, "hall", "halls")`. Each is `text-[0.625rem] font-bold uppercase tracking-[0.2em] text-night-muted`, rendered only when the count is not `""`.
  - The room sub-list is removed.
- Foot (right column above `md:`, `md:self-end`; under the links below it): `m-menu-item grid gap-3 pt-6 max-w-[420px]`, with `--enter-i` after the links. In order:
  - `<Link className={cn(REQUEST_LINK, "justify-center border-brass/80 text-night-ink hover:bg-brass hover:text-night")}>` when `reserve` is set.
  - The Call and WhatsApp outline buttons as today.
  - `<ThemeToggle withLabel />`.
- Each link and the request button call `close` on click, as today.

- [ ] **Step 4: The wipe in `motion.css`**

Block 9, replacing nothing:

```css
@media (prefers-reduced-motion: no-preference) {
  .m-menu-panel[data-state="open"] {
    animation: m-wipe-down 600ms var(--m-ease) both;
  }
  .m-menu-panel[data-state="closed"] {
    animation: m-wipe-up 350ms ease-in both;
  }
}
```

In block 12, add the keyframes: `m-wipe-down` from `clip-path: inset(0 0 100% 0)` to `inset(0)`, and `m-wipe-up` from `inset(0)` to `inset(0 0 100% 0)`. The motion layer sits above the utilities, so these win over the Sheet's `slide-in-from-top`. Its `motion-reduce:animate-none` leaves no animation, so Radix unmounts the panel at once.

Bump the `m-menu-item` delay base from 120ms to 240ms, so the rows rise as the wipe passes them. Add `.m-menu-panel` to the index comment at the top of `motion.css`.

- [ ] **Step 5: Run the menu tests**

Run: `npm run test:e2e -- e2e/navbar.spec.ts`
Expected: all PASS.

- [ ] **Step 6: Update `CLAUDE.md`**

Rewrite the navbar description to match the spec:
- Clear at the top and ivory with a blur once scrolled (the dark theme's page colour there).
- An 88px box with a 72px visible bar once scrolled, made of the surface and row layers; `--header-h` is the scrolled height and `--header-top-h` the top one.
- The wordmark and tagline. There is no `BrandMark` any more: remove its sentence.
- The links in spaced capitals with a centre-drawn underline.
- One outlined request button (`REQUEST_LINK`).
- No number, WhatsApp or theme switch in the bar. The theme switch is in the footer's bottom line and the menu.
- The fold at 76rem.
- `overlay` (`<Header overlay />`, home only): night ink over the photo at the top, at every width; ivory once scrolled.
- The full-screen night menu (`SiteMenu`): it wipes down; two columns above 900px; counts for Rooms and Banquet; no room names.

Keep every other sentence of the passage (link order, `aria-current`, `reserve`, the phone bar).

- [ ] **Step 7: Run the whole suite**

Run: `npm run lint && npx tsc --noEmit && npm run format:check && npm test && npm run build && npm run test:e2e`
Expected: every command exits 0; Playwright reports no failures.

- [ ] **Step 8: Commit**

```bash
git add src/components/layout/HeaderBar.tsx src/app/motion.css CLAUDE.md e2e/navbar.spec.ts
git commit -m "Open the navbar's menu full screen, wiping down over the page"
```
