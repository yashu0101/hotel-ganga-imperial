# Hotel updates of 14 December 2026: design

Branch: `feat/redesign` (draft PR #15). Size: a set of small content and navigation changes, plus the hotel's first
real room photos.

## Why

On 14 December the hotel sent a notes file and 21 WhatsApp photos. The notes rename the restaurant, name the bar and
the halls, rename two menu items, add a travel partner and set new room rates. The photos are the first real pictures
of the rooms and lobby. They go into the redesign, not the live site, because the menu they refer to is the one the
redesign rebuilt, and the halls exist only on this branch.

## Goals

1. The menu reads **Rooms · Services · Re-Treat Bar · Dining · Banquet · Contact**.
2. The restaurant is **Triveni Multi-Cuisine Restaurant** everywhere, and **Re-Treat** is the **bar**. Until now
   Re-Treat was the restaurant, from the hotel's answers of 10 December.
3. The halls are **Trisul** (up to 300 guests, fourth floor) and **Tarang** (up to 150 guests, lower level).
4. **Atlas Tour & Travels** appears as the hotel's travel partner, just below the home page hero.
5. Rooms carry one rate each, shown with "+ GST": Deluxe ₹4,000, **Premium** ₹5,000 (renamed from Superior),
   Suite ₹7,500, Family ₹6,000. None of them is a sample any more.
6. Each room shows a real photo, and the home page gallery shows the hotel's real photos.

## Non-goals

- A photo gallery on each room page. A room still shows one photo; the extra shots go in the home gallery. This can
  be proposed separately.
- The two portraits in the folder. They go up once we know who they are.
- The login details in the notes. The deployer sets them in Vercel. They never go into this public repo or this
  document.
- Changing web addresses. `/celebrations` and `/dining` stay as they are; only the labels change.

## Anti-goals

- Never state a room fact the hotel hasn't approved, and never promise a discount, availability or confirmation.
- Never let a photo with a person in it, or a photo of the wrong room, carry the hotel's name.
- No "Restaurant restaurant" style repetition when the new name replaces the old one.

## Approaches

The open choices were settled with the user on 14 December (all four recommended options):

| Choice | Picked | Not picked |
|---|---|---|
| Rates | One rate per room, second room renamed **Premium** (the newer note beats the printed card) | Keep "Superior"; treat the figures as single rates and wait for double rates |
| Room photos | Use the grouping by look (below); confirm it with the hotel before launch | Gallery only until the hotel confirms |
| Re-Treat Bar link | A **Re-Treat Bar section on `/dining`**; the menu item jumps to it | Its own `/bar` page, which would hold only a name and hours today |
| Atlas partner | A slim **strip right under the hero** | A footer line on every page; next to the founder in Meet our team |

How the live database gets the new rooms content: **staff edit it in Admin → Room Types after the deploy** (my call).
That is how the 10 December answers were applied. The other way would be a one-time code upgrade that rewrites stored
rooms, and it could overwrite edits staff have made since.

## The design

**Menu (`src/lib/navigation.ts`, `HeaderBar.tsx`, footer, error page).** The order is Rooms · Services ·
Re-Treat Bar · Dining · Banquet · Contact. "Weddings & events" becomes "Banquet" and keeps its halls dropdown.
"Services" goes to the home page's services section (`/#services`), and "Re-Treat Bar" to `/dining#bar`. The footer
links follow the new names, and so do the breadcrumbs on the hall and package pages. The navbar must still fit at
1101 px and wider, with the request button on screen.

**Names (`src/lib/config.ts`).** The restaurant's name lives in one constant, and the bar gets its own constant,
"Re-Treat Bar". Places that used to append " restaurant" to the name are reworded, so that headings, the page title,
the description, the footer and the Hotel JSON-LD read naturally. Example: "Triveni restaurant and Re-Treat Bar".

**Services section (`Facilities.tsx`).** The home section is renamed "Services", with the id `services`. Its content
is unchanged.

**Bar section (`/dining`).** A section with the id `bar`, titled Re-Treat Bar. It shows the bar's opening hours from
Admin → Settings (2:00 pm – 11:00 pm today) and one line that claims nothing beyond "the hotel's bar". There is no
photo, because the hotel hasn't sent one.

**Partner strip (home page, between the hero and Offers).** Text: "Our travel partner: Atlas Tour & Travels, since
1983". It doesn't link anywhere, because no web address for Atlas is known. It is a quiet band in the site's style
and has nothing to do with booking.

**Halls (`DEFAULT_HALLS`, `data/db.json`).** The names become Trisul and Tarang, with web addresses `trisul` and
`tarang`. Ids, capacities, locations and the representative photo stay the same, since no hall photo has been sent.

**Rooms (`SITE_CONFIG.rooms`, `data/db.json`).**

- Rates: the single rates are set as listed and the double rates are removed. The Family Room loses `sampleRate`.
- The second room becomes "Premium Room" at `/rooms/premium-room`. `superior-room` moves to `previousSlugs`, so
  that address redirects. The stored id is unchanged.
- Each room gets `sample: false` and its new photo.
- Rates already show with "per night + GST" in the redesign, so no new tax wording is needed.

**Photos (`public/images/`).** Each file is resized to at most 1600 px on its long side, saved as JPEG with no
metadata, and given a descriptive name. The originals stay out of the repo.

| File | Source (WhatsApp, 14 Dec) | Used as |
|---|---|---|
| `room-deluxe.jpeg` | 4.51.47 PM (1) | Deluxe photo + gallery |
| `room-deluxe-2.jpeg` | 4.51.47 PM (2) | Gallery |
| `room-premium.jpeg` | 4.54.47 PM (1), left edge cropped to remove a person reflected in the mirror | Premium photo + gallery |
| `room-premium-2.jpeg` | 4.54.46 PM | Gallery |
| `room-suite.jpeg` | 4.59.43 PM | Suite photo + gallery |
| `room-suite-lounge.jpeg` | 4.59.42 PM | Gallery |
| `room-family.jpeg` | 5.00.17 PM (4080 px original) | Family photo + gallery |
| `room-twin.jpeg` | 5.14.07 PM | Gallery ("Guest room with twin beds") |
| `lobby.jpeg` | 5.18.12 PM | Gallery, and `PHOTOS.lobby` with `sample: false` |

Left out: 4.51.48 and 4.54.45 (a person in the doorway), both corridor shots (bare wires hang from the ceiling) and
the portrait-orientation duplicates. With the exterior and front desk photos, the gallery holds 11 real photos,
which passes `GALLERY_MINIMUM` (8), so it appears on the home page.

**Family Room wording (my call, for the hotel to confirm).** The photo approved as the Family Room shows one double
bed and one single bed, while its text says "Twin beds". The wording changes to match the photo ("A double and a
single bed"), and the item goes on the list of things to confirm with the hotel.

**Docs and tests.** CLAUDE.md is updated: the Premium name and redirect, the restaurant and bar names, the menu, and
the halls. The unit and e2e tests that name Superior, Re-Treat, Weddings & events or the old hall names are updated.
All the checks CLAUDE.md lists run, including `test:e2e`, because the menu and public pages change.

## After the deploy (staff and deployer, not code)

- Admin → Room Types: on each room, set the rate, clear the double rate, set the photo and untick "sample". On the
  second room, also set the name to Premium Room and the address to `premium-room`. Staff can untick the Family
  rate's sample flag in the same pass.
- Admin → Halls: check the names, in case the halls table already existed in the live database.
- Vercel: the deployer sets the admin login from the hotel's notes.

## Ask the hotel

- The spelling of the hall names: "Trisul" or "Trishul"? "Trang" or "Tarang"? Answered for the smaller hall on
  21 December 2026: "Tarang" (the names below now use it; db.ts moves stored "Trang" on).
- Confirm which photos show which room, and the Family Room's beds.
- The names and roles of the two people in the portraits.
- Photos of the halls, restaurant, bar, pool and exterior, and a corridor shot with the light fittings in place.
- A logo or web address for Atlas Tour & Travels, if they want the partner strip to link.

## Left to the builder

The exact strip and section styling within the redesign's tokens, the gallery order, the alt text and captions
(describe what is visible, no unapproved facts), and test details.
