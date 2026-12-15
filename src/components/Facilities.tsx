import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { PHOTOS } from "@/lib/config";
import type { Hall } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The hotel's facilities, in one list for the home page's Services section and the room pages (seo.ts keeps the same
 * names for the Hotel structured data). `kind` places each in the Services section: "feature" is captioned under the
 * photo, "main" sits in the row along the waterline, "basic" goes in the "Throughout your stay" line.
 *
 * Icons are one family of line drawings on a 32-unit grid, drawn by FacilityIcon with a 1.5 stroke and round ends.
 * Each is drawn inside 3–29 and centred on 16,16 (by its outline, so a wide icon and a tall one balance), with at
 * least 2.5 units between parallel lines so it stays legible at 28px. Every stroke carries pathLength={1}, so
 * motion.css (block 7) can draw it in; a solid part (the Wi-Fi dot) has none and fades in instead. Keep a new icon to
 * the same rules.
 */
export const FACILITIES = [
  {
    id: "pool",
    kind: "feature",
    // Pool ladder above two waves.
    icon: (
      <>
        <path
          pathLength={1}
          d="M3 20c3 0 3 2 6.5 2s3.5-2 6.5-2 3 2 6.5 2 3.5-2 6.5-2M3 26c3 0 3 2 6.5 2s3.5-2 6.5-2 3 2 6.5 2 3.5-2 6.5-2"
        />
        <path pathLength={1} d="M10 18V6a2 2 0 0 1 4 0M18 18V6a2 2 0 0 1 4 0M10 10h8M10 14h8" />
      </>
    ),
    label: "Rooftop swimming pool",
  },
  {
    id: "spa",
    kind: "main",
    // Lotus: a centre petal in a bowl of two side petals.
    icon: (
      <>
        <path
          pathLength={1}
          d="M16 25.5c-3.6-3.4-5-7.4-5-11.2 0-3 1.8-5.6 5-7.8 3.2 2.2 5 4.8 5 7.8 0 3.8-1.4 7.8-5 11.2z"
        />
        <path
          pathLength={1}
          d="M11.3 17.1C8.6 15.5 5.9 14.9 3.5 15c.4 5.8 5.2 10.5 12.5 10.5S28.1 20.8 28.5 15c-2.4-.1-5.1.5-7.8 2.1"
        />
      </>
    ),
    label: "Spa",
  },
  {
    id: "gym",
    kind: "main",
    // Dumbbell: two plates and a collar each side of the bar.
    icon: (
      <>
        <rect pathLength={1} x="6.5" y="8" width="4" height="16" rx="1.5" />
        <rect pathLength={1} x="21.5" y="8" width="4" height="16" rx="1.5" />
        <path pathLength={1} d="M10.5 16h11" />
        <path
          pathLength={1}
          d="M6.5 11.5H5A1.5 1.5 0 0 0 3.5 13v6A1.5 1.5 0 0 0 5 20.5h1.5M25.5 11.5H27a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-1.5"
        />
      </>
    ),
    label: "Gym",
  },
  {
    id: "table-tennis",
    kind: "main",
    // Paddle (blade with the rubber's edge, flared neck, handle) and ball. Drawn upright and turned 45°, so the
    // blade's outline is an ellipse arc rotated by 45.
    icon: (
      <>
        <path
          pathLength={1}
          d="M10.36 14.98A8.5 8 45 1 1 16.02 20.64c-1.14-.38-2.65.1-3.35.8l-3.4 3.4a2.2 2.2 0 0 1-3.11-3.11l3.4-3.4c.7-.7 1.18-2.21.8-3.35z"
        />
        <path pathLength={1} d="M10.15 10.44l10.41 10.41" />
        <circle pathLength={1} cx="23.5" cy="24.5" r="2.5" />
      </>
    ),
    label: "Table tennis",
  },
  {
    id: "banquet",
    kind: "main",
    // Serving cloche on its platter: handle, a highlight on the dome, the rim and the tray.
    icon: (
      <>
        <path pathLength={1} d="M5 21a11 11 0 0 1 22 0M3 21h26M6 24.5h20" />
        <path pathLength={1} d="M14.4 10.12V8.6a1.6 1.6 0 0 1 3.2 0v1.52M10 16.5a7.5 7.5 0 0 1 3.44-2.55" />
      </>
    ),
    label: "Banquet halls",
  },
  {
    id: "wifi",
    kind: "basic",
    // Wi-Fi: three arcs around one centre, over a solid dot.
    icon: (
      <>
        <path
          pathLength={1}
          d="M11.76 19.26a6 6 0 0 1 8.48 0M7.87 15.37a11.5 11.5 0 0 1 16.26 0M3.98 11.48a17 17 0 0 1 24.04 0"
        />
        <circle cx="16" cy="23.5" r="1.6" fill="currentColor" stroke="none" />
      </>
    ),
    label: "High-speed Wi-Fi",
  },
  {
    id: "power",
    kind: "basic",
    // Battery with a charge bolt: stored power for when the mains fail.
    icon: (
      <>
        <rect pathLength={1} x="3.5" y="8.5" width="22" height="15" rx="2.5" />
        <path
          pathLength={1}
          d="M25.5 13.5H27a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-1.5M16.25 12l-3.75 4h4l-3.75 4"
        />
      </>
    ),
    label: "Power backup",
  },
  {
    id: "security",
    kind: "basic",
    // Shield with a check.
    icon: (
      <>
        <path pathLength={1} d="M16 4.5l9 3.5v7c0 6.5-3.7 10.2-9 12.5-5.3-2.3-9-6-9-12.5V8z" />
        <path pathLength={1} d="M12.25 15.5 15 18.25l4.75-4.75" />
      </>
    ),
    label: "24/7 security",
  },
] as const;

type Facility = (typeof FACILITIES)[number];

const ofKind = (kind: Facility["kind"]) => FACILITIES.filter(f => f.kind === kind);

/** A facility's icon. Decorative: its name is always written beside it. */
function FacilityIcon({ facility, className }: { facility: Facility; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn("services-icon shrink-0 text-brand", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {facility.icon}
    </svg>
  );
}

/** Hover, or focus on a link in it, lifts a facility's icon a little (the item is the `group`). */
const iconLift = "transition-[translate] duration-(--m-hover) ease-(--m-ease)";
const liftBy = {
  large: "motion-safe:group-hover:-translate-y-1 motion-safe:group-focus-within:-translate-y-1",
  small: "motion-safe:group-hover:-translate-y-0.5",
};

const pool = PHOTOS.pool;
/** "Trisul and Trang". */
const hallList = new Intl.ListFormat("en-GB", { type: "conjunction" });

/**
 * Home page, under the name the hotel chose for it, "Services" (14 December 2026; the menu links here). The pool leads
 * with its photo. A brass waterline (a nod to the pool and to the Ganga) then runs across the section, with the spa,
 * gym, table tennis and banquet halls along it, and the things every stay has go in a quiet line at the end: guests
 * expect them rather than come for them. Hours stay out until the hotel confirms them.
 *
 * Motion (motion.css block 7): the waterline draws across from the left and each icon draws itself in as its part is
 * revealed; on hover or keyboard focus a facility's icon lifts and a brass hairline draws under it.
 */
export default function Facilities({ halls = [] }: { halls?: Hall[] }) {
  const [feature] = ofKind("feature");
  return (
    <Section id="services" aria-labelledby="services-heading">
      <Container>
        <div className="grid items-center gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-14">
          <SectionHeader className="mb-0 max-sm:mb-0">
            <h2 id="services-heading">Services</h2>
            <p>
              A pool on the roof, a spa, a gym and table tennis, with banquet halls for your functions. Ask the hotel
              about opening times when you plan your stay.
            </p>
          </SectionHeader>
          {/* Photo first on wide screens; on phones it follows the heading. */}
          <figure className="md:order-first">
            {/* A small sample photo: shown at its own proportions, never cropped or stretched. Unveiled from the
                waterline up as it scrolls in; a slow zoom on hover (the frame clips it). */}
            <div data-reveal="unveil" className="group relative max-w-[520px] overflow-hidden bg-band">
              <Image
                src={pool.src}
                alt={pool.caption}
                width={520}
                height={465}
                sizes="(max-width:900px) 100vw, 40vw"
                className="m-zoom h-auto w-full"
              />
              {pool.sample && (
                <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                  Representative photo
                </Badge>
              )}
            </div>
            <figcaption data-reveal="up" className="mt-3.5 flex items-center gap-3 font-heading text-lg leading-[1.2]">
              <FacilityIcon facility={feature} className="size-8" />
              {feature.label}
            </figcaption>
          </figure>
        </div>

        {/* The waterline: one wave, repeated, so it keeps its shape at any width. */}
        <svg
          data-reveal="fade"
          aria-hidden="true"
          focusable="false"
          className="services-wave mt-10 h-3.5 w-full text-brass md:mt-16"
        >
          <defs>
            <pattern id="services-wave" width="56" height="14" patternUnits="userSpaceOnUse">
              <path
                d="M0 7c7 0 7-5 14-5s7 5 14 5 7 5 14 5 7-5 14-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#services-wave)" />
        </svg>

        {/* Two by two on phones and tablets, one row from 901px, with a hairline between neighbours. */}
        <ul data-reveal-group="up" className="m-0 grid list-none grid-cols-2 p-0 md:grid-cols-4">
          {ofKind("main").map(f => (
            <li
              key={f.id}
              className="group m-rule relative pt-7 pb-6 max-md:odd:pr-5 max-md:even:border-l max-md:even:pl-5 max-md:[&:nth-child(n+3)]:border-t md:border-l md:px-7 md:pt-9 md:pb-3 md:first:border-l-0 md:first:pl-0"
            >
              <FacilityIcon facility={f} className={cn("size-11 md:size-14", iconLift, liftBy.large)} />
              <p className="m-0 mt-3.5 font-heading text-lg leading-[1.2] md:mt-5 md:text-xl">{f.label}</p>
              {f.id === "banquet" && (
                <p className="m-0 mt-2 text-sm text-muted-foreground">
                  {halls.length > 0 && <>{hallList.format(halls.map(h => h.name))}. </>}
                  <Link href="/banquet" className="whitespace-nowrap">
                    See the halls
                  </Link>
                </p>
              )}
            </li>
          ))}
        </ul>

        <div
          data-reveal="up"
          className="mt-6 flex flex-col gap-3.5 border-t pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-10 md:mt-14"
        >
          <p id="services-basics" className="m-0 text-sm text-muted-foreground">
            Throughout your stay
          </p>
          <ul
            aria-labelledby="services-basics"
            className="services-basics m-0 flex list-none flex-col gap-3.5 p-0 sm:flex-row sm:flex-wrap sm:gap-x-10"
          >
            {ofKind("basic").map(f => (
              <li key={f.id} className="group flex items-center gap-2.5 text-sm font-semibold">
                <FacilityIcon facility={f} className={cn("size-7", iconLift, liftBy.small)} />
                {f.label}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </Section>
  );
}
