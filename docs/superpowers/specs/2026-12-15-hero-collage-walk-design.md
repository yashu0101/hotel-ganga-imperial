> Replaced on 19 December 2026 by 2026-12-19-hero-full-photo-design.md.

# Home hero: collage, then step inside (short design)

Approved by the user on 15 December 2026 after the mockups (mix 1 of "B + D", the faster version).

## Why

The user found the split night hero (copy left, facade photo right, dates bar below) dull, and wants a hero that
"goes with scrolling". An arched "through the gate" version was built and rejected the same day; four scroll
mockups followed, then three mixes of "Step inside" (B) and "Photo collage" (D). They picked mix 1 and asked for a
little faster scrolling.

## What guests see

1. **Opening (D's look):** a light page (sandstone `bg-background`; night blue in the dark theme). On the left, the
   welcome as today: "Sarnath, Varanasi", the h1 "A warmer welcome in Sarnath.", the lede built from data (`.hero-lede`),
   check-in/out and restaurant hours, the tagline. On the right, the hotel's own photos as white-bordered prints:
   the night facade (large, tilted 1.5°, captioned "Hotel Ganga Imperial at night"), the lobby, the suite's sitting
   area and the front desk team.
2. **Scrolling (B's walk):** the small prints drift away and the welcome fades as the facade print grows to fill the
   hero (its border thins to nothing, it straightens). The view then moves in through the doors, crossfades into
   the lobby ("Inside / Lobby lounge / the hours") and then into the Premium Room.
3. **The end:** "Your room / Four room types / the room names, from ₹4,000 a night + 5% GST", the dates bar
   (`StayBar`) and "See the rooms". On desktop this rises over the room photo (shaded from the left) as the walk
   ends; on phones it is a night band that slides up over the photo's lower edge.

Speed: about 200vh of scrolling for the whole walk. It was 260vh (the faster mockup, about 30% less than the first version), then about a quarter faster again on 16 December 2026, at the user's request.

**Phones and upright screens** (≤900px, or any portrait window): the welcome comes first in the normal flow, then
the pinned photo area with the prints stacked around the facade, then the same walk.

## Fallbacks

The walk runs only where the browser has CSS scroll-driven animations, motion is allowed, and the window is at
least 600px tall. Everywhere else (reduced motion, Firefox for now, no JavaScript, short windows) the hero is the
opening still: welcome and prints, then the dates bar band. Nothing is ever hidden there.

## Constraints

- Motion rules (CLAUDE.md, motion.css): only transform, opacity, clip-path and filter animate; nothing loops; gated on
  `prefers-reduced-motion: no-preference`; content visible without JavaScript. Scroll-linked work follows
  `.m-parallax`: `@supports (animation-timeline: view())`.
- One filled button per view: the dates bar's "See rates" (`data-reserve-cta`). It's off screen until the walk ends,
  so the phone bar keeps its own request button until then without any change.
- Copy comes from approved data, as now. The end stop isn't a heading ("Four ways to stay" is the Rooms section's h2).
- Photos: `PHOTOS.exterior`, `lobby`, `roomSuiteLounge`, `frontDesk`, `roomPremium`; all the hotel's own.

## Approaches considered

- **Pure CSS scroll timeline (chosen):** the track's own view timeline drives one keyframe animation per element
  (`animation-range` slices of `contain`). No scroll handler, no hydration jump, the same pattern as `.m-parallax`;
  browsers without it get the still opening.
- **JavaScript sets a progress variable on scroll (the mockup's way):** works in Firefox too, but needs a scroll
  handler, and content hidden before scripts run would stay hidden if they fail. Rejected.
- **Animating the print's box (left/top/width/height) as in the mockup:** layout animation is off-limits; the
  facade grows with `clip-path: inset()` instead, and the photo inside scales from a "cover the print" size to "cover
  the hero" (the starting scale is set per container aspect ratio band, so it always covers without JavaScript).

## Left to the builder

Exact print positions per layout, the starting-scale bands, the ranges for each step (the mockup's timings), and the
e2e tests: the walk at desktop size, the still version with reduced motion, and the phone order.
