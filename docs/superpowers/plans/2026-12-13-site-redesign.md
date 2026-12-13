# Guest site redesign ("Ganga Dusk") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the public site to the research doc's design direction and fix its audit defects, then add the staff request pipeline.

**Architecture:** Same Next.js app router and storage. The two public stylesheets are replaced by a token-based design system split by area (`globals.css` tokens/base/controls, `site.css` chrome and shared sections, `pages.css` page layouts, `book.css` the request form). Shared chrome (`Header`, `Footer`, `MobileBar`) is used by every guest page. Unconfirmed hotel facts stay hidden, as today.

**Tech Stack:** Next.js 16.4, React 19.3, plain CSS, `next/font` (Fraunces with the `opsz` axis + Mulish), node:test, Playwright.

**Spec:** `docs/research/reports/Hotel website redesign research.md` (v2, 13 Dec 2026): R3 (tokens, type), R4 (defects), R5 (page by page), R6 (`/book`), R7 (SEO), sections 2–3 and 9.4 (pipeline). The spec is untracked in the main checkout; read it there.

## Global Constraints

- Requests, not bookings: never promise availability, confirmation or a discount; no payment or revenue UI.
- Facts the hotel has not confirmed are never shown (`""` stays hidden). No capacity, distance, reply time or policy is invented. Sample photos keep a visible "Representative photo" chip; sample prices say "Sample price".
- Palette (R3 table, verbatim): `--bg` `#F5EFE4`/`#10172A`; `--surface` `#FFFBF4`/`#18213A`; `--band` `#E9DCC4`/`#151D33`; `--text` `#1B2134`/`#EFE8DC`; `--muted` `#5B5548`/`#BDB7AB`; `--brand` `#273A6B`/`#A9BDF0`; `--cta` `#A84E1B` ink `#FFFAF2` (night/dark: `#F0A940` ink `#1A1206`); `--cta-hover` `#9A4715`/`#F6C16E`; `--line` `#DCCFB9`/`#2F3A57`; `--input-border` `#857A68`/`#77809A`; `--selected-bg` `#E8ECF6`/`#24325A`; `--error` `#A3262A`/`#FFB3AB`; `--success` `#2D6A43`/`#8FD3A5`; `--warning` `#8A5600`/`#F2C46B`; `--brass` `#C9A15B` (ornament only, never text on light); `--night` `#10172A`, `--night-2` `#18213A`, `--night-deep` `#0B1120`, night ink `#EFE8DC`.
- Type: Fraunces (opsz) display, Mulish body 17 px, scale 13/15/17/21/27/33/42/52/66, body line-height 1.6, display 1.1; nothing below 13 px; prices, times and numbers in Mulish `lining-nums tabular-nums` weight 600. Fallback display stack `Georgia, "Times New Roman", serif`.
- Scales: spacing 4/8/12/16/24/32/48/64/96; radius 2 px (999 px for round icon buttons); two shadows; one easing `cubic-bezier(0.22, 1, 0.36, 1)`, 200/400 ms; z-index sticky 50, header 100, overlay 200, dialog 300; breakpoints 1100/900/600/360 only.
- One filled (saffron) button per view; links are indigo; card actions use the outline button. No all-caps eyebrows, no "01/02" on non-sequences, no hover lifts, no "→" glued to labels.
- Theme: saved choice, else `prefers-color-scheme`, else light. Hero, footer, request slip and CTA bands are night panels in both themes.
- Motion: section headings reveal once (opacity + 12 px, 300 ms); everything else still; reduced motion respected; no welcome gate, no 3D building.
- WCAG 2.2 AA: 24×24 px targets, visible focus, `scroll-padding` for the sticky header and phone bar.

## Review Focus

- A home "dates bar" link with bad or out-of-range dates (`?checkin=2020-01-01`, `?checkout` before `?checkin`, > 90 nights, > 730 days ahead): `/book` must ignore the bad values, not show an error before the guest acts. Test in Task 5.
- "Any room" (no preference) requests: must save with 1–10 rooms, show no estimate, and appear in the staff list and calendar without crashing the room filter. Test in Task 5 (unit) and the e2e run.
- A guest with no email: the receipt must not offer `/track`, and the copied reference must be the 8-character one shown. Test in Task 6.
- Light, dark and OS-default themes on first visit with no saved choice: no flash, toggle works, admin still follows the theme. Checked in Task 1 and the e2e run.
- Pages with no halls, no packages, no team or no offers active: sections disappear rather than leave empty headings. Test in Task 4 (e2e `pages.spec.ts`).

---

### Task 1: Design system, fonts, theme default

**Files:** Modify `src/app/globals.css` (rewrite), `src/app/layout.tsx`, `src/lib/context.tsx`; delete `src/app/hospitality.css` (its rules move to `site.css`/`pages.css` in later tasks); create `src/app/site.css`, `src/app/pages.css`, `src/app/book.css` (imported in `layout.tsx`).

- [ ] Tokens from Global Constraints as custom properties under `:root, [data-theme="light"]`, `[data-theme="dark"]` and `@media (prefers-color-scheme: dark) { :root:not([data-theme]) }`; `.night` re-points `--text`, `--muted`, `--brand`, `--cta*`, `--line` for night panels in both themes.
- [ ] Base (`:where()` element styles so `admin.css` still wins), type scale classes, `.wrap`, `.btn` (`btn-solid` saffron, `btn-line` outline, `btn-quiet`), `.text-link`, form controls (`--input-border`, 2 px `--brand` focus ring, placeholder `--muted`), `.chip`, `.sr-only`, `.skip`, `.ui-icon`, login page styles kept working.
- [ ] `layout.tsx`: `Fraunces({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--font-display" })`, `Mulish` with `latin-ext`; drop `data-theme="dark"`; before-paint script sets the saved theme only (welcome-seen logic and `<noscript>` gate style removed). Title "Hotel Ganga Imperial, Sarnath, Varanasi | Rooms, rooftop pool & banquet halls"; description names Sarnath, Varanasi.
- [ ] `context.tsx`: initial theme = `document.documentElement.dataset.theme` or OS preference; toggling saves to `localStorage`.
- [ ] Verify: `npx tsc --noEmit`, `npm run build`; `/admin` login screen still styled in both themes.

### Task 2: Shared chrome

**Files:** Rewrite `src/components/Header.tsx`, `src/components/Footer.tsx`, `src/components/InteriorShell.tsx`, `src/components/MotionEffects.tsx`; replace `MobileReserve.tsx` with `src/components/MobileBar.tsx`; create `src/lib/request-copy.ts`; delete `DoorIntro.tsx`, `Experience.tsx`, `BackToTop.tsx`; `error.tsx` in the shell; create `src/app/global-error.tsx`.

**Interfaces:** Produces `Header({ reserve?: ReserveAction | null })`, `MobileBar({ reserve?: ReserveAction; whatsappText?: string })`, `Footer()` (async server component reading `getSettings()` for check-in/out and restaurant/bar hours and `legalEntity`), `REQUEST_COPY` (every "no payment / not confirmed" string), `ROOM_REQUEST = { href: "/book", label: "Request a stay" }`.

- [ ] Header: wordmark → `/`; links Rooms (`/rooms`), Dining (`/dining`), Weddings & events (`/celebrations`), Contact (`/contact`); `aria-current="page"` on the section's pages; tap-to-call main number, WhatsApp icon link, filled reserve button (absent on `/book`). Same component on home (see-through over the hero until scrolled) and elsewhere (solid). ≤1100 px: full-screen menu with focus trap, Esc, scroll lock, theme toggle inside.
- [ ] MobileBar (≤900 px, not on `/book`): Call · WhatsApp · reserve (filled), ≥48 px targets, `env(safe-area-inset-bottom)`, hidden while the on-screen keyboard is open (`visualViewport` height < 75% of `innerHeight`).
- [ ] Footer: invite ("A stay to look forward to.") + filled button; columns Stay (rooms, dining, weddings & events), Help (policies & FAQs, track a request, privacy), Reach us (address on one line, each phone a `tel:` link, WhatsApp, email, Get directions, check-in/out and Re-Treat/bar hours from settings); river wordmark kept; base: "© {year} {legalEntity}". Removed: GM line and the Atlas preview link.
- [ ] MotionEffects reveals only `.section-head` once.
- [ ] Verify: e2e `navbar.spec.ts` rewritten for the new links passes.

### Task 3: Home page

**Files:** `src/app/page.tsx`; rewrite `Hero.tsx`, `Rooms.tsx` (+ `RoomCard`), `Amenities.tsx` (→ facilities), `Events.tsx` (halls), `Dining.tsx`, `GuestClarity.tsx` (how a request works), `Offers.tsx`, `Team.tsx`, `Gallery.tsx` (takes `photos`, home renders it only with ≥ 8 non-sample photos); create `StayBar.tsx` (client), `Location.tsx`, `FaqTeaser.tsx`; delete `About.tsx`; `src/lib/config.ts` (Superior photo → `/images/image-52.jpeg`, `LANDMARKS` moved here from `contact/page.tsx`, unused `NAV_ITEMS`, `venue`, `EXPERIENCE_STEPS` removed); `data/db.json` Superior image.

- [ ] Order: Hero + StayBar, Offers (only when one is current), Location, Rooms (all visible rooms), Facilities, Weddings (halls from `getHalls()`), Dining, How a request works + team, FAQ teaser (three existing `GUEST_FAQS`).
- [ ] Hero: place line "Sarnath, Varanasi"; H1 "A warmer welcome in Sarnath."; lede built from data: room-type count, lowest non-sample single rate ("from ₹5,000 a night + GST"), rooftop pool, Re-Treat, banquet halls (no capacity); facade image with `fetchPriority="high"`.
- [ ] StayBar: check-in, check-out (defaults to next day), guests; submits GET to `/book` with `checkin`, `checkout`, `guests`; button "See rates".
- [ ] Rooms: H2 "{Count} ways to stay"; lede "Indicative rates per night, before GST. The hotel confirms your rate and room when it replies."; rate on two lines plus "per night + GST"; sample rates show "Sample rate"; approved fact chips only; actions "Request this room" (outline) and "Room details" link; no room numbers.
- [ ] Location: H2 "Sarnath on your doorstep, Varanasi within reach"; address; `LANDMARKS` as approximate road distances (labelled approximate); "a UNESCO World Heritage Site" linked to `https://whc.unesco.org/en/decisions/9171`; Get directions.
- [ ] Verify: `npm run build`; screenshots at 1440 and 390 px in both themes.

### Task 4: Interior pages

**Files:** `src/app/rooms/page.tsx`, `src/app/rooms/[slug]/page.tsx`, `src/app/dining/page.tsx`, `src/app/celebrations/page.tsx`, `src/app/celebrations/halls/[slug]/page.tsx`, `src/app/celebrations/packages/page.tsx`, `src/app/guest-information/page.tsx`, `src/app/contact/page.tsx`, `src/app/privacy/page.tsx`, `src/app/track/page.tsx`, `src/app/not-found.tsx`, `src/components/BookingWays.tsx`, `src/lib/hotel-content.ts` (`privacyLastUpdated` → "13 December 2026").

- [ ] `/rooms`: H1 "Rooms and suites in Sarnath"; comparison table only once a size/bed/occupancy fact is approved; thumbnails carry the sample chip.
- [ ] `/rooms/[slug]`: no eyebrow; fact chips; rate "₹X single / ₹Y double per night + GST"; one "In the room" list; facts section only when approved; allocation steps and "Room style" gallery removed; facilities as one line linking `/#facilities`; policies + reply-time row (when set); other rooms via `RoomCard`; `BreadcrumbList` JSON-LD; title "{room} in Sarnath, Varanasi | Hotel Ganga Imperial".
- [ ] `/dining`: H1 "Re-Treat restaurant and bar"; hours sentence from settings; sample items labelled "Sample price"; "Menu and prices".
- [ ] `/celebrations`: H1 "Weddings and banquets in Sarnath, Varanasi"; "marriage hall" in the lede; sample packages labelled; buttons pinned to card bottoms. Hall and package pages restyled with sample labels and `BreadcrumbList`.
- [ ] `/guest-information` H1 "Policies and FAQs"; `/contact` H1 "Contact and directions", each number its own `tel:` link (the first labelled "Calls and WhatsApp"); `/privacy` browser-storage paragraph mentions only the theme.
- [ ] Verify: e2e `pages.spec.ts`, `celebrations.spec.ts`, `booking-ways.spec.ts`, `team.spec.ts` updated and passing.

### Task 5: `/book` pre-fill, any-room, form fixes

**Files:** `src/app/book/BookingRequest.tsx`, `src/lib/reservation.ts`, `src/app/api/book/route.ts` (if needed), `src/components/admin/format.ts` (any-room label), `tests/reservation.test.mjs`, `e2e/book.spec.ts`.

**Interfaces:** Produces `ANY_ROOM = "Any room type"` in `reservation.ts`; `prefillFromLink(search: string, today: string): { checkin: string; checkout: string; guests: number | null; rooms: number | null }` (pure, exported for tests).

- [ ] Test `prefillFromLink`: valid dates kept; past, malformed, > `MAX_DAYS_AHEAD`, checkout ≤ checkin and > `MAX_NIGHTS` dropped; checkout missing → checkin + 1; guests 1–20 and rooms 1–10 else null.
- [ ] Test `resolveStay` with `roomType: ANY_ROOM`: saved as a room stay (`event: false`, `roomsRequested` 1–10, no `roomId`, checkout required).
- [ ] Implement both; form starts on "Any room type: the hotel suggests one" unless `?room=` is present; estimate hidden for it.
- [ ] Form copy: phone help "We'll reply on WhatsApp or by phone. Indian numbers don't need +91."; email help "Add an email to check your request's status online."; offer code behind "Have an offer code?" (open when `?code=`), help "The hotel checks the offer's dates and conditions and applies it when it confirms your rate."; estimate "Indicative, before GST. The hotel confirms the final rate."; promise "You agree the price and terms before anything is confirmed"; nights and weekdays beside the dates; selected cards use `--selected-bg` + 2 px `--brand` border + check; ≤900 px sticky summary bar ("2 nights · ₹11,000 before GST · Send request").
- [ ] Verify: `npm test`, e2e `book.spec.ts`.

### Task 6: Receipt and tracking

**Files:** `src/components/RequestReceipt.tsx`, `src/components/TrackRequest.tsx`, `src/app/api/track/route.ts`, `tests/reservation.test.mjs`.

- [ ] Test: `/api/track` returns `roomType` without the `Banquet - ` / `Banquet hall - ` prefixes and with a `kind` of `room | event | dining`.
- [ ] Receipt: one H1 "Request received, not yet confirmed"; reference, summary, "Nothing has been charged and no room is held yet." plus the reply window when set; WhatsApp pre-filled with the reference; "Track your request" only with an email; copy, print and save use the 8-character reference.
- [ ] Track: dates as "Sat, 20 Dec 2026 to Mon, 22 Dec 2026"; completed wording per kind.

### Task 7: Structured data and metadata

**Files:** `src/lib/seo.ts`, `src/app/page.tsx`, room/hall pages, every page's `metadata`, `tests/reservation.test.mjs`.

- [ ] Tests: `address` is a `PostalAddress` (streetAddress "Ledhupur, Near Power House", addressLocality "Sarnath, Varanasi", addressRegion "Uttar Pradesh", postalCode "221007", addressCountry "IN"); `containsPlace` lists visible rooms as `HotelRoom` with `url`; `department` has a `Restaurant` named "Hotel Ganga Imperial Re-Treat" with opening hours from settings when parseable; description says "banquet halls" (plural) and never "Premium"; `breadcrumbJsonLd(items)` output; no `AggregateRating`, no `starRating`.
- [ ] Implement; every page title carries Sarnath or Varanasi where it targets a search intent.

### Task 8: Full verification

- [ ] `npm run lint`, `npx tsc --noEmit`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:e2e` (welcome spec deleted with the gate).
- [ ] Screenshot review of every public page at 1440, 900, 390 px in light and dark; fix what looks wrong.
- [ ] Update `CLAUDE.md` (stylesheets, chrome, welcome gate gone, theme default, any-room requests).

### Task 9 (Phase B): Staff request pipeline

Separate plan once Phase A is merged: `docs/superpowers/plans/2026-12-13-request-pipeline.md` (statuses New/Contacted/Quotation sent/Follow-up/Confirmed/Lost with `pending` kept as the stored key for New, lost reasons, `contactedAt`, internal notes, category, idempotency key and duplicate flag, removal of placeholder gender/city/country, response-time report).

## Not built here (needs the hotel or an outside account)

`/sarnath` and `/accessibility` (checked distances and facts, D6), fraud notice wording (D8), GST amount in the estimate (accountant), reply window (D2), staff email alert and guest acknowledgement (email provider + DNS), analytics provider, Firewall rules, real photography (D5).
