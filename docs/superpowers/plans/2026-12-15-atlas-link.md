# Atlas Partner Link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The home page's travel partner strip links "Atlas Tour & Travels" to `https://atlastravelvns.com`.

**Architecture:** One constant in `config.ts`, one link in `PartnerStrip.tsx` (external icon + `NewTabNote`, as the
site's other new-tab links), and the home page e2e test updated from "no link" to "this link".

**Tech Stack:** Next.js 16 server component, Tailwind v4 utilities, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-atlas-link-design.md`

## Global Constraints

- Address: `https://atlastravelvns.com` (no trailing slash, no `www`).
- Opens in a new tab: `target="_blank" rel="noopener"` (keeps the referrer origin so Atlas sees the hotel as the source).
- Visible text unchanged: "Our travel partner: Atlas Tour & Travels, founded in 1983".

## Review Focus

- Dark theme and the `bg-band` strip: the link keeps the site's link colour and stays readable.
- Narrow phones (360px): the icon never wraps onto a line of its own, away from the name.
- Keyboard: the link shows the site's focus outline.
- Scroll reveal: the link sits inside the existing `data-reveal="up"` span; no new reveal is nested.

---

### Task 1: Link the partner strip

**Files:**
- Modify: `src/lib/config.ts` (beside `UNESCO_SARNATH_URL`)
- Modify: `src/components/PartnerStrip.tsx`
- Test: `e2e/pages.spec.ts` ("the home page leads with its rooms and prices …")

**Interfaces:**
- Produces: `export const TRAVEL_PARTNER_URL = "https://atlastravelvns.com"` in `src/lib/config.ts`.

- [ ] **Step 1: Change the test.** Replace `await expect(partner.getByRole("link")).toHaveCount(0);` with:

```ts
const atlas = partner.getByRole("link", { name: "Atlas Tour & Travels (opens in a new tab)", exact: true });
await expect(atlas).toHaveAttribute("href", "https://atlastravelvns.com");
await expect(atlas).toHaveAttribute("target", "_blank");
await expect(atlas).toHaveAttribute("rel", "noopener");
await expect(partner.getByRole("link")).toHaveCount(1);
```

- [ ] **Step 2: Run it and see it fail.** `npx playwright test e2e/pages.spec.ts -g "leads with its rooms"`: FAIL,
  link not found.
- [ ] **Step 3: Implement.** Add `TRAVEL_PARTNER_URL`; in `PartnerStrip`, wrap the name in
  `<a href={TRAVEL_PARTNER_URL} target="_blank" rel="noopener">` with `<Icon name="external" />` after the name (kept
  on the name's line) and `<NewTabNote />`. Update the component's doc comment.
- [ ] **Step 4: Run it and see it pass.** Same command: PASS.
- [ ] **Step 5: Full checks.** `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`,
  `npm run test:e2e`: all pass.
