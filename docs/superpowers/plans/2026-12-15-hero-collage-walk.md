# Home hero: collage, then step inside — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the home hero with the approved "collage, then step inside" scroll walk, with a still fallback.

**Architecture:** `Hero.tsx` (server component) renders the welcome, a track holding a sticky stage, and the end
block. Layout is Tailwind utilities in the component, with a `walk:` custom variant (app.css) for the scrolling mode
and `md:landscape:` for the side-by-side layout. motion.css section 6 holds the start frame (clip-path, transforms)
and one scroll-driven animation per element on the track's named view timeline `--hero-walk`.

**Tech Stack:** Next.js 16 / React 19, Tailwind CSS v4, CSS scroll-driven animations, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-hero-collage-walk-design.md`

## Global Constraints

- Animate only transform (incl. `translate`/`rotate`/`scale`), opacity, clip-path, filter; nothing loops.
- The walk only under `@supports (animation-timeline: view())` + `prefers-reduced-motion: no-preference` +
  `min-height: 600px` (the `walk` variant). Otherwise the still opening, dates bar visible.
- Keep: `section[aria-labelledby="hero-title"]`, h1 `#hero-title` "A warmer welcome in Sarnath.", `.hero-lede`,
  `StayBar` (form "Your dates"), "See the rooms" → `/rooms`, `fromPrice()`/`listed()` copy, one h1, no new heading.
- Side-by-side only at `md:landscape:` (≥901px and landscape); otherwise stacked (welcome first, in flow).
- Brass is never text on a light surface; the welcome's kicker words are `text-muted-foreground` (brass in dark).
- Edit only motion.css section 6 (another session has uncommitted edits in section 8).
- E2E runs: check `netstat -ano | findstr :3100` first and pass `--output` to a private folder.

## Review Focus

1. Keyboard: tabbing into the dates bar must scroll it into view (it's off screen, never `visibility: hidden`).
2. The phone bar's request button: shown during the walk, hidden once "See rates" is on screen (unchanged logic).
3. Short or upright windows (e.g. 1024×1366, 1366×600): no overlapping text, the facade print fully covered.
4. Dark theme: the welcome stays readable (tokens, not fixed colours).
5. Reduced motion: no tall empty track; dates bar right after the photos.

---

### Task 1: The still hero (fallback layout)

**Files:** Modify `src/components/Hero.tsx`, `src/app/app.css` (add `@custom-variant walk`), `src/app/motion.css`
(section 6: replace the `m-hero-mist` block with the start-frame rules); Test `e2e/pages.spec.ts`.

**Interfaces — produces (class hooks used by Task 2):** `hero-welcome`, `hero-track`, `hero-stage`, `hero-canvas`
(`@container hero`, size), `hero-print` (+ `hero-print-1..3`), `hero-face`, `hero-face-shadow`, `hero-face-frame`,
`hero-face-window`, `hero-face-fit`, `hero-face-zoom`, `hero-face-caption`, `hero-lobby`, `hero-room`, `hero-shade`,
`hero-inside`, `hero-hint`, `hero-end`. Canvas vars (numbers, % of canvas): `--hero-t/r/b/l` = 12/14/26/14
stacked, 12/14/18/55 side; `--hero-k0` start scale; section var `--hero-stage`.

- [ ] **Step 1: Failing tests** in `e2e/pages.spec.ts`:
  - `with reduced motion the hero is still: the welcome, the hotel's photos, then the dates bar` —
    `emulateMedia({ reducedMotion: "reduce" })`; the facade image (alt starting "Hotel Ganga Imperial at night") and
    captions "Lobby lounge", "Suite sitting area", "Our front desk team" visible; hero height < 2 × viewport; the
    form "Your dates" top ≥ facade print bottom; "See the rooms" visible; `.hero-inside` hidden.
  - `on phones the welcome comes first, then the photos and the dates bar` — 390×844: h1 bottom ≤ facade top.
- [ ] **Step 2:** run them; expect FAIL (no captions/prints yet).
- [ ] **Step 3: Implement** the markup and still layout. Stage height: stacked `min(125vw,640px)`, side
      `clamp(560px,100svh − header,900px)`. Start scale bands (container queries on `hero`): stacked 0.62, ≥1:1 → 0.72;
      side 0.70, ≥7/5 0.60, ≥8/5 0.525, ≥9/5 0.467, ≥2/1 0.42, ≥12/5 0.35. Facade fit box `max(100cqw,120cqh)` wide,
      6:5, centred, start transform `translate((l−r)/2 cqw, (t−b)/2 cqh) scale(k0)`; window and frame
      `clip-path: inset()` to the photo rect (frame 10px out, 40px at the bottom), group `rotate: -1.5deg` about the
      print centre. Side prints (% of canvas): stacked 1 right 3 top 3 w30 h20 4°, 2 left 3 bottom 5 w34 h22 −5°,
      3 right 4 bottom 3 w36 h21 3°; side 1 right 4 top 3 w15 h28, 2 left 50 bottom 5 w17 h32, 3 right 6 bottom 3 w17 h29.
- [ ] **Step 4:** run the two tests and the existing home tests; expect PASS.

### Task 2: The walk

**Files:** Modify `src/components/Hero.tsx` (walk classes), `src/app/motion.css` section 6; Test `e2e/pages.spec.ts`.

- [ ] **Step 1: Failing test** `the hero walks from the collage through the doors to the dates bar as you scroll`
      (default 1280×720): hero height > 2.5 × viewport; at load the form "Your dates" isn't in the viewport and
      `.hero-room` opacity is 0; after `scrollIntoViewIfNeeded()` on the form it is in the viewport and `.hero-room`
      has opacity 1.
- [ ] **Step 2:** run; expect FAIL.
- [ ] **Step 3: Implement.** Track `walk:` height `--hero-stage + 260vh` (200vh since 16 December), `view-timeline: --hero-walk block`, inset
      `header-h bar-h`; stage sticky at the header. Ranges (`contain` %): hint 0–6 fade; prints 0–18 drift out
      (1: up 40cqh, 2: −12cqw 30cqh, 3: 12cqw 34cqh; fade); face grow 4–24 (clips → `inset(0)`, fit → `none`,
      rotate → 0); shadow and caption fade 4–12; door zoom 26–50 (scale 4.2 about 54% 80%, ease-in); lobby 44–78
      (in by 52, out from 70, scale 1.3→1); shade 46–52; inside caption 52–69 (in by 58, out from 64); room 70–78.
      Welcome fades on its own view timeline (exit 0–35% side, 0–100% stacked). End block: side+walk absolute at the
      section bottom, transparent over the shade; stacked+walk `-mt-[30svh]` night band over the pinned photo.
- [ ] **Step 4:** run all home and navbar e2e tests; expect PASS. Screenshot desktop/phone/dark at p 0, .2, .5, 1.

### Task 3: Finish

- [ ] Update CLAUDE.md's Motion paragraph (the hero's walk, the `walk` variant).
- [ ] Run lint, `tsc --noEmit`, `format:check`, `npm test`, `build`, full `test:e2e`; read every output.
- [ ] Fresh-eyes review of the diff; fix Critical/Important; report to the user (no commit unless asked).
