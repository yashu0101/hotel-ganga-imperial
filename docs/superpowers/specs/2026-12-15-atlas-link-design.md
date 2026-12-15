# Link the travel partner strip to Atlas Tour & Travels (design, 15 December 2026)

**Intent.** The hotel asked (14 December 2026) to show Atlas Tour & Travels as its travel partner. The home page strip
under the hero names Atlas in plain text because no web address was known. Atlas's own project (`atlas-tours`) records
its live address, `https://atlastravelvns.com` (live since 27 November 2026; checked: it answers 200). The user asked
to link it up.

**Goals.** In the partner strip, the name "Atlas Tour & Travels" links to `https://atlastravelvns.com`.

**Non-goals.** No footer line (the redesign removed the old "Powered by Atlas" footer link, which pointed at a preview
domain, and chose the strip instead). Atlas is not added to the founder's ventures: the hotel's founder text doesn't list
it. No link from the Atlas site back to the hotel (a separate change in that project).

**Approaches considered.**

1. Link the name in the existing strip (chosen): one place, where the hotel asked for the partner to appear.
2. Also restore a footer line on every page: rejected, the redesign deliberately dropped it.
3. A separate "Visit Atlas" button in the strip: rejected, a second button competes with the page's one filled button
   and adds weight to a deliberately quiet band.

**Design.**

- `ATLAS_URL` (or a small `TRAVEL_PARTNER` record) in `src/lib/config.ts` holds the address, beside `UNESCO_SARNATH_URL`.
- `PartnerStrip.tsx`: the name becomes `<a href target="_blank">` with the site's `external` icon after it and
  `NewTabNote` for screen readers, as the other new-tab links do.
- `rel="noopener"` rather than the site's usual `noreferrer` (builder's call, approved): Atlas's visitor stats can then
  show that people came from the hotel; the referrer policy (`strict-origin-when-cross-origin`) sends only the origin.
- The e2e home test asserts one link to `https://atlastravelvns.com` that opens in a new tab, in place of "no link".

**Left to the builder.** Link styling within the strip (inherits the site's link colour and underline).
