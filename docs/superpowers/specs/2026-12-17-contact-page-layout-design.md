# Contact page: people first, then the contact boxes (17 December 2026)

## Intent

The user wants the Contact page (`/contact`) to lead with the people (the founder, then the team with photos, roles
and numbers), with the two contact boxes below them, and the page to read more professionally. Every phone number should
say what it is for.

## Goals

- Order: intro → founder panel → "Meet our team" → the two contact boxes → closing banner and footer (unchanged, from
  `InteriorShell`). The user chose this order (option A) over "founder last" and "founder on the home page only".
- No empty gap in the left box: the boxes come out about the same height (option 1, chosen by the user).
- Each number is labelled with what it is for.
- Guest wording in the site's voice: "we / us / our", "request", sentence case (decided 17 December 2026).

## Non-goals and anti-goals

- No new facts: no front-desk hours, pick-up service, WhatsApp on numbers not confirmed for it, or number purposes the
  hotel hasn't given.
- The founder's text is unchanged (grammar-only rule until the hotel approves changes).
- The home page is unchanged, including the team's wording there. The team's order stays as staff set it in the admin.

## Approaches considered (box layout)

1. **Rebalance (chosen).** The address and "Get directions" move into the left box; the right box keeps the distances.
   Both boxes come out about the same height, with nothing invented to fill space.
2. Each box at its own height: the quickest fix, but the left box would end about 250px above the right one.
3. One wide three-column panel: tidy on desktop, but a bigger rebuild that stacks into one long card on phones anyway.

## Design

**Intro** (`PageIntro`, h1 "Contact and directions" unchanged). Lede: "Call any of our team directly, or reach our front
desk by phone, WhatsApp or email. You can also send a request with your dates and we will reply." Under it, a link
"Phone numbers and directions" (down-arrow icon) to `#contact-details`, because the founder and team now come first and
on phones the boxes are about three screens down.

**Founder.** `Founder` as it is, straight after the intro.

**Team.** `Team` gets an optional lede prop. On Contact: heading "Meet our team" (unchanged) with the lede "You are
welcome to call any of us directly. For reservations and questions about your stay, please start with our front desk."
The home page keeps its current lede. Plain page background (the founder panel above is night, the boxes below are on
the band).

**Contact boxes** (section `id="contact-details"`, band background, cards as now with `m-lift`):

- Left, "Call, write or visit us":
  - A small label "Reservations and front desk" over the numbers.
  - One line per number with its label on the right (beside it from 601px, under it on phones):
    - +91 96218 50293: "Front desk · calls and WhatsApp" (the front desk's team card and WhatsApp use it).
    - +91 96218 50294: "Reservations · calls" (from the hotel's printed tariff card).
    - +91 96218 50292: "Reservations · calls" (the hotel's reply gave it as a reservations number).
    - These purposes are kept per number in `config.ts`, so a number set by an env var with no known purpose shows only
      "Calls".
  - The email line ("Email").
  - The address with a pin icon, and a "Get directions" link (Google Maps, new tab) under it.
  - At the foot: "Request a stay" (the one filled button, `data-reserve-cta`) and "WhatsApp" (outline), as now.
- Right, "Getting here": the distances list as it is (h3 "Approximate distances by road", the rows, the note).

**Metadata.** Description: "Call, WhatsApp or email Hotel Ganga Imperial in Sarnath, Varanasi: our team's direct
numbers, the address, and road distances to Dhamek Stupa, the ghats and the airport."

## Tests

- e2e `team.spec.ts`: the founder is still above the team; add that the team is above the contact boxes on `/contact`.
- e2e `pages.spec.ts` (contact lines): update the label expectations; add the address line and the intro's jump link.
- Run lint, `tsc --noEmit`, `format:check`, unit tests, build and `test:e2e` (the Contact page is visited by e2e).

## Left to the builder

- Exact spacing, the label's type style, and how the address line sits in the list (it must stay in line with the
  number lines and keep the 44px tap target for "Get directions").
- Checking both themes and the phone layout with screenshots, including the band behind the boxes.
