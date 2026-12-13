# Top navbar rebuilt with shadcn/ui (short design)

Date: 2026-12-13 · Branch: `feat/redesign` · Status: approved 2026-12-13, with a full-width bar and a logo

## Why

The user likes the redesign, but the top navbar looks plain. The links sit right against the wordmark. The right side is a phone number plus three icons with no labels. At 1024 px every link folds into "Menu". The user wants a more polished bar, built with shadcn/ui components on Tailwind (chosen 2026-12-13).

## Goals

- One balanced bar on every guest page: wordmark left, menu centred, ways to reach the hotel right.
- shadcn/ui components: **Navigation Menu** (desktop dropdowns), **Sheet** (phone menu) and **Button**.
- A **Rooms** dropdown: the visible room types with their indicative rate, linking to each room page, plus "All rooms & rates".
- A **Weddings & events** dropdown: the active halls with their capacity, Packages, and the celebrations overview.
- The menu stays inline down to 900 px. Only phones (≤900 px) get the Menu button.
- Same behaviour guarantees as today: Esc closes, focus is kept inside the phone menu and returns to the button, the page doesn't scroll behind it, the current section is marked, and the header is 64 px tall on phones.

## Non-goals

- Restyling other pages or moving their CSS to Tailwind. The other session ("Website spacing and layout fixes with shadcn") is doing that; see Coordination.

## Anti-goals (a failure even if it works)

- Any change to existing pages caused by Tailwind's reset. Tailwind's base styles (preflight) stay off.
- Showing sample room photos as if they were real. All four room photos are samples today, so the dropdown shows no room thumbnails. Its one picture is the real night photo of the facade.
- Promising availability, confirmation or a discount. Rates say "per night, plus GST" and the line under them says the hotel confirms every request.

## Approaches considered

1. **shadcn with Tailwind, scoped to the header** (picked by the user): this is the real shadcn code. The costs are two styling systems side by side, an exception to the no-Tailwind rule, and an estimated 20 KB more script.
2. Radix primitives styled in plain CSS: the same behaviour and the rule stays, but it isn't shadcn's code.
3. Moving the whole site to Tailwind: this means rewriting about 3,000 lines of CSS. Ruled out.

## Design

**Desktop (≥1100 px), 72 px, night panel, full width**

```
|(GI) HOTEL               Rooms ▾   Dining   Weddings & events ▾   Contact        Reservations      (wa) (☾) │ [ Request a stay ]|
|     Ganga Imperial                                                               +91 96218 50293                                  |
 ^ far left edge (gutter only)                                                                                   far right edge ^
```

- **Full width** (user, 2026-12-13): the bar is not held to the 1200 px page column. The logo and hotel name sit at the far left of the screen, and the contact details and actions at the far right, with only the page gutter (`--gutter`, 20–40 px) at each edge.
- **Logo:** the repo has no logo file. A stand-in brass monogram "GI" goes in a ring next to the "Hotel / Ganga Imperial" wordmark, in its own `BrandMark` component so the hotel's real logo can replace it. The hotel needs to be asked for its logo (SVG or a large PNG). The monogram is decorative (`aria-hidden`), and the link keeps the accessible name "Hotel Ganga Imperial, home".
- Brand left, tools right, and the menu midway between them: the brand and the tools take equal shares of the spare width. The build changed this from a grid that centred the menu on the screen, because the brand and the tools are never the same width (about 200 px and 450–500 px), so at 1280 px a centred menu crowded the tools.
- Links: Mulish 15 px / 600. A brass underline grows from the centre on hover. The current section keeps a solid brass underline (`aria-current="page"`, also on a dropdown trigger).
- Phone: a small "Reservations" label above the number, so the number explains itself. WhatsApp and the theme switch are ghost icon buttons (44 px targets), separated from the button by a thin rule.
- **Request a stay**: a shadcn `Button` in marigold on night. Its label and link still follow the page (`reserve` prop). There is no button on `/book`.
- Scrolled: the bar stays solid, with a hairline and a soft shadow (`is-scrolled` kept).

**Rooms dropdown**

```
┌──────────────────────────────────────────────────────────────┐
│ ┌────────────────┐  Deluxe Room                from ₹5,000   │
│ │  facade photo  │  Superior Room              from ₹6,000   │
│ │  All rooms &   │  Suite                      from ₹6,500   │
│ │  rates  →      │  Family Room  Sample rate   from ₹5,500   │
│ └────────────────┘  Indicative, per night, plus GST.          │
│                     The hotel confirms every request.         │
└──────────────────────────────────────────────────────────────┘
```

**Weddings & events dropdown**: a featured "Weddings & events" card (→ `/celebrations`), then each active hall with its capacity (→ `/celebrations/halls/<slug>`), then "Packages" (→ `/celebrations/packages`). Empty facts are left out, as everywhere else.

**Tablet (900–1100 px)**: the links fold into the Menu Sheet. The phone (as an icon), WhatsApp, the theme switch and the request button stay in the bar. The build changed this: with the links inline as well, the bar was wider than the screen from 901 to about 1040 px, and the request button was cut off.

**Phone (≤900 px), 64 px**: wordmark plus a "Menu" button. That button opens a shadcn `Sheet` from the right: full width on phones, at most 420 px on tablets, night panel. The Sheet contains:

- Rooms, Dining, Weddings & events and Contact in Fraunces, with the room names as small links under Rooms
- Policies & FAQs
- the request button
- Call, WhatsApp and the theme switch

The phone bar at the bottom is unchanged.

**Data**

- `Header.tsx` becomes an async server component with the same props. It loads the visible rooms and the active halls through `getHeaderMenu()` (new, in `src/lib/navigation-data.ts`), then renders the new client component `HeaderBar.tsx`. The menu objects it passes are small:
  - each room: name, slug, rate and the sample-rate flag
  - each hall: name, slug and capacity
- `page.tsx` and `InteriorShell` stay unchanged.
- The client callers switch to `HeaderBar`:
  - `error.tsx` has no data, so there Rooms and Weddings & events stay plain links without a dropdown.
  - `BookingRequest.tsx` gets the menu from `book/page.tsx`. Both files belong to the other session. It agreed that I make exactly those lines in their own commit, after messaging it just before.

**Tailwind / shadcn setup: done by the other session**, which I follow:

- Tailwind v4 via `@tailwindcss/postcss`; `components.json` (new-york style, rsc); `cn()` in `src/lib/utils.ts`.
- **No preflight.** The site's stylesheets (and `admin.css`, wrapped) go into a `legacy` cascade layer below `components` and `utilities`, so Tailwind utilities win over the site's element styles. A small reset applies only to shadcn `[data-slot]` elements.
- `@theme inline` points the shadcn colour names at the Ganga Dusk tokens:
  - background → `--bg`, card → `--surface`, foreground → `--text`
  - primary → `--brand`, accent/cta → `--cta`, border → `--line`, ring → `--brand`
  - so a `.night` panel recolours them automatically
  - radius 2 px; `font-sans` → body font, `font-display` → display font; `dark:` follows `data-theme`
- Breakpoints use the site's own: `xs` 361, `sm` 601, `md` 901, `lg` 1101. The header folds at `max-md` (≤900).
- `button` comes with the site's variants (`cta`, `outline`, `ghost`, `link`). I add `navigation-menu` and `sheet` with `npx shadcn@latest add` once the setup is committed, and never overwrite `button`.
- Portalled content (the Sheet) gets the `night` class itself. Animations respect `prefers-reduced-motion`.
- The CSP needs no change: inline styles are already allowed, and nothing loads from a third party.

**Tests and docs**

- Update `e2e/navbar.spec.ts`:
  - the same items on every page
  - dropdown triggers and their links
  - the current section
  - the phone header ≤64 px
  - the Sheet traps focus, closes with Esc and returns focus
- Add a check that the existing pages look unchanged: screenshots before and after at 1440 / 1024 / 390 px.
- Update CLAUDE.md's header description (one header, data from `getHeaderMenu()`, the fold at 900 px). The other session writes the Tailwind/styling rule there.
- Report the script size after the build, against the 150 KB budget, which is already at 158 KB.

## Coordination

Another session ("Website spacing and layout fixes with shadcn") is moving the rest of the public site to shadcn in the same worktree. The split is agreed:

- **It owns:** the shared setup (packages, the PostCSS config, `components.json`, `utils.ts`, the CSS layers and theme block in `globals.css`, the CSS imports in `layout.tsx`, `ui/button` and the other shared primitives), and every other public page and component.
- **I own:**
  - `Header.tsx`, the new `HeaderBar.tsx` and `navigation-data.ts`, plus `navigation.ts`
  - `ui/navigation-menu` and `ui/sheet`
  - the header rules in `site.css`: section 1, the menu-panel rules in section 7 and the header rules in section 8. I delete them once Tailwind replaces them.
  - `e2e/navbar.spec.ts` and `error.tsx`
- Both sessions commit by explicit path only. I start building after its "setup committed" message.

## Left to the builder

- Exact spacing within the existing scales.
- The icons: shadcn's lucide icons inside the `ui` components, and the site's own `Icon` everywhere else.
- How the room links under Rooms in the phone menu are laid out.
