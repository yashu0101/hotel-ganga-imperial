# Contact page: people first Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/contact` shows the founder and the team first, then two balanced contact boxes, with each phone number labelled with what it is for.

**Architecture:** A pure `phoneNote()` helper in `src/lib/contact.ts` builds each number's label from a purpose list in `config.ts`. The page (`src/app/contact/page.tsx`) is reordered and its two cards rebalanced; `Team` gets an optional lede so Contact can word it differently from the home page.

**Tech Stack:** Next.js 16 server components, Tailwind v4 utilities, shadcn `Button`/`Card`, lucide-react icons, node:test unit tests, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-17-contact-page-layout-design.md`

## Global Constraints

- Guest copy: "we / us / our", "request" (never book/booking/submit), sentence case headings.
- No new facts: no hours, pick-ups, or WhatsApp on numbers other than the configured WhatsApp number.
- Founder text and the home page stay as they are.
- One filled button per view: "Request a stay" keeps `data-reserve-cta`; everything else is `outline` or `link`.
- Motion: keep `data-reveal`/`data-reveal-group` on the cards' contents; never nest a revealed element in another.
- Commit only when the user asks: this branch carries other uncommitted work.

## Review Focus

1. Phones ≤360px: the number's label goes under it, the address wraps, nothing runs out of the card.
2. The jump link lands with the boxes' section below the sticky navbar (globals.css `scroll-padding-top` handles it; the e2e test checks it).
3. A number set by an env var that matches no known purpose shows only "Calls" (or "Calls and WhatsApp").
4. Dark theme: the band behind the boxes and the night founder panel stay distinct from their neighbours.
5. The box heights stay close at 1440px and 1101px (no gap above the buttons): check by screenshot.

---

### Task 1: Phone number labels

**Files:**
- Modify: `src/lib/config.ts` (beside `SITE_CONFIG.contact`)
- Modify: `src/lib/contact.ts`
- Test: `tests/reservation.test.mjs` (next to "hotel contact links are only built from usable numbers")

**Interfaces:**
- Produces: `PHONE_PURPOSES: readonly { number: string; purpose: string }[]` in `config.ts`, and
  `phoneNote(phone: string, whatsapp: string, purposes: readonly { number: string; purpose: string }[]): string`
  in `contact.ts` (`whatsapp` is the configured WhatsApp number, `""` when none).

- [ ] **Step 1: Write the failing test** `"each contact number says what it is for, and whether it takes WhatsApp"`:

```js
const contact = load("src/lib/contact.ts");
const { PHONE_PURPOSES } = load("src/lib/config.ts", {}, { process: { env: {} } });
assert.equal(contact.phoneNote("+91 96218 50293", "919621850293", PHONE_PURPOSES), "Front desk · calls and WhatsApp");
assert.equal(contact.phoneNote("+91 96218 50294", "919621850293", PHONE_PURPOSES), "Reservations · calls");
assert.equal(contact.phoneNote("+91 96218 50292", "919621850293", PHONE_PURPOSES), "Reservations · calls");
// A number with no known purpose (set by an env var) says only how to use it.
assert.equal(contact.phoneNote("+91 11111 22222", "919621850293", PHONE_PURPOSES), "Calls");
assert.equal(contact.phoneNote("+91 11111 22222", "911111122222", PHONE_PURPOSES), "Calls and WhatsApp");
assert.equal(contact.phoneNote("+91 96218 50293", "", PHONE_PURPOSES), "Front desk · calls");
```

- [ ] **Step 2: Run it and see it fail**

Run: `node --test --test-name-pattern="says what it is for" tests/reservation.test.mjs`
Expected: FAIL (`phoneNote` is not a function)

- [ ] **Step 3: Implement**

`PHONE_PURPOSES` in `config.ts` with the three numbers and purposes "Front desk" (50293), "Reservations" (50294), "Reservations" (50292), each with a comment on where it comes from (team card + WhatsApp; tariff card; the hotel's reply). `phoneNote()` in `contact.ts`: channels = "calls and WhatsApp" when `sameNumber(phone, whatsapp)`, else "calls"; purpose from the first entry whose number is `sameNumber`; returns `"<Purpose> · <channels>"`, or the channels capitalised when there is no purpose.

- [ ] **Step 4: Run it and see it pass**

Run: `node --test --test-name-pattern="says what it is for" tests/reservation.test.mjs`
Expected: PASS

### Task 2: Reorder and rebalance the Contact page

**Files:**
- Modify: `src/components/Team.tsx` (props and the `SectionHeader` lede)
- Modify: `src/app/contact/page.tsx`
- Test: `e2e/pages.spec.ts` (the "contact lists each number…" test), `e2e/team.spec.ts` ("the Contact page shows the same team section")

**Interfaces:**
- Consumes: `PHONE_PURPOSES`, `phoneNote()` from Task 1.
- Produces: `Team` accepts `lede?: React.ReactNode` (default: today's text, so the home page is unchanged).

- [ ] **Step 1: Update the e2e tests first**

In `pages.spec.ts`, rename the test to "contact lists each number with what it is for, then the address" and assert:

```ts
await expect(lines.getByRole("listitem").filter({ hasText: "+91 96218 50293" })).toContainText("Front desk · calls and WhatsApp");
await expect(lines.getByRole("listitem").filter({ hasText: "+91 96218 50294" })).toContainText("Reservations · calls");
await expect(lines.getByRole("listitem").filter({ hasText: "+91 96218 50292" })).toContainText("Reservations · calls");
await expect(lines.getByRole("listitem").filter({ hasText: "+91 96218 50294" })).not.toContainText("WhatsApp");
const box = page.getByRole("region", { name: "Call, write or visit us" });
await expect(box.getByText(/Ledhupur, Near Power House, Sarnath/)).toBeVisible();
await expect(box.getByRole("link", { name: /Get directions/ })).toHaveAttribute("href", /google\.com\/maps/);
// The intro's link jumps to the boxes, which land below the sticky navbar.
await page.getByRole("link", { name: "Phone numbers and directions" }).click();
await expect(page).toHaveURL(/#contact-details$/);
const bar = (await page.getByRole("banner").boundingBox())!;
expect((await page.locator("#contact-details").boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
```

In `team.spec.ts`'s Contact test, after `checkTeam(page)`, assert the team's top is above `#contact-details`'s top (same `top` evaluate pattern as `checkTeam`).

- [ ] **Step 2: Implement `Team`'s `lede` prop** (default = the current sentence).

- [ ] **Step 3: Rebuild `page.tsx`** to the spec's Design section:
  - Order: `PageIntro` → `<Founder />` → `<Team members={team} lede="You are welcome to call any of us directly. For reservations and questions about your stay, please start with our front desk." />` → the boxes `Section` (`id="contact-details"`, `band`, `aria-label` removed in favour of the two cards' headings).
  - Intro lede exactly: "Call any of our team directly, or reach our front desk by phone, WhatsApp or email. You can also send a request with your dates and we will reply." Then a `Button variant="link"` to `#contact-details`, text "Phone numbers and directions", lucide `ArrowDown` icon.
  - Each card is a region named by its h2 (`aria-labelledby`), so the e2e can find "Call, write or visit us".
  - Left card h2 "Call, write or visit us"; label "Reservations and front desk" (small, bold, muted) above `.contact-lines`; number notes from `phoneNote(phone, c.whatsapp, PHONE_PURPOSES)` (drop the `whatsapp &&` guard only if `phoneNote` already returns "calls" when no WhatsApp href exists: pass `whatsapp ? c.whatsapp : ""`); email line as now; then the address (pin icon, `<address>`) with a `Button variant="link"` "Get directions" (new tab, `NewTabNote`) under it; then the existing foot buttons.
  - Right card h2 "Getting here", then `<Distances />` unchanged.
  - `metadata.description` exactly: "Call, WhatsApp or email Hotel Ganga Imperial in Sarnath, Varanasi: our team's direct numbers, the address, and road distances to Dhamek Stupa, the ghats and the airport."
  - Update the page's comments (order, why the boxes come last).

- [ ] **Step 4: Check it by eye**

Screenshot `/contact` at 1440, 1101, 390 and 360 wide, light and dark (Playwright, `reducedMotion: "reduce"`, scroll to the foot first so lazy photos load). Expected: founder → team → boxes; box bottoms within ~40px of each other at 1440 and 1101; nothing overflows at 360.

- [ ] **Step 5: Run the full checks**

Run: `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:e2e`
Expected: all pass. Update `CLAUDE.md`'s `/contact` mention if the order is described there.
