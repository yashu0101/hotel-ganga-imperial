import * as React from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { PHOTOS } from "@/lib/config";
import { cn } from "@/lib/utils";

/**
 * The hotel's facilities, in one list shared by the home page, room pages and the Hotel structured data (seo.ts),
 * so they never disagree. Icons are 32px line drawings.
 */
export const FACILITIES = [
  {
    icon: "M3 20c3 0 3 2 6.5 2s3.5-2 6.5-2 3 2 6.5 2 3.5-2 6.5-2M3 26c3 0 3 2 6.5 2s3.5-2 6.5-2 3 2 6.5 2 3.5-2 6.5-2M10 18V6a2 2 0 0 1 4 0M18 18V6a2 2 0 0 1 4 0M10 10h8M10 14h8",
    label: "Rooftop swimming pool",
  },
  {
    icon: "M16 26c-6-3-9-7-9-11 3 0 6 2 9 6 3-4 6-6 9-6 0 4-3 8-9 11zM16 21c-2-4-2-9 0-13 2 4 2 9 0 13z",
    label: "Spa",
  },
  { icon: "M3 16h26M7 10v12M11 8v16M21 8v16M25 10v12", label: "Gym" },
  {
    icon: "M5 24v-8a3 3 0 0 1 6 0v3h10v-3a3 3 0 0 1 6 0v8zM8 24v3M24 24v3M11 19V12a5 5 0 0 1 10 0v7",
    label: "Club lounge",
  },
  { icon: "M16 3v4M10 7h12l-2 5h-8zM8 28V16h16v12M5 28h22M12 20h8", label: "Banquet halls" },
  { icon: "M12 12a7 7 0 1 0 0 .1M17 17l9 9M24 6a2 2 0 1 0 0 .1", label: "Table tennis" },
  {
    icon: "M3 12a19 19 0 0 1 26 0M7 16.5a13 13 0 0 1 18 0M11 21a7 7 0 0 1 10 0",
    label: "High-speed Wi-Fi",
    circle: true,
  },
  { icon: "M18 3L8 18h7l-2 11 11-16h-7z", label: "Power backup" },
  { icon: "M16 3l10 4v8c0 7-4 11-10 14C10 26 6 22 6 15V7zM12 16l3 3 6-6", label: "24/7 security" },
] as const;

/**
 * Two columns from 601px; an odd last item spans both, so it never sits alone beside an empty cell. On hover a brass
 * hairline draws under the row and its icon lifts a little (motion.css block 7: the icon also settles in as its row
 * is revealed).
 */
export function FacilityList({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "grid list-none grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2",
        className,
      )}
      {...props}
    >
      {FACILITIES.map(f => (
        <li key={f.label} className="group m-rule relative flex items-center gap-3 border-b py-2 text-sm font-semibold">
          <svg
            viewBox="0 0 32 32"
            aria-hidden="true"
            className="facility-icon size-7 shrink-0 text-brand transition-[scale,translate] duration-(--m-hover) ease-(--m-ease) motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-110"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={f.icon} />
            {"circle" in f && <circle cx="16" cy="25" r="1.5" />}
          </svg>
          {f.label}
        </li>
      ))}
    </ul>
  );
}

const pool = PHOTOS.pool;

/**
 * Home page: the pool, then everything else the hotel offers, under the name the hotel chose for it, "Services" (14
 * December 2026; the menu links here). Hours stay out until the hotel confirms them.
 */
export default function Facilities() {
  return (
    <Section id="services" aria-labelledby="services-heading">
      <Container className="grid items-center gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-12">
        {/* A small sample photo: shown at its own proportions, never cropped or stretched. */}
        {/* Unveiled from the waterline up as it scrolls in; a slow zoom on hover (the frame clips it). */}
        <figure data-reveal="unveil" className="group relative max-w-[520px] overflow-hidden bg-band">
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
        </figure>
        <div>
          <SectionHeader className="mb-8">
            <h2 id="services-heading">Services</h2>
            <p>A rooftop pool, a spa and a quiet lounge. Ask the hotel about opening times when you plan your stay.</p>
          </SectionHeader>
          {/* Rows drift up one by one in reading order. */}
          <FacilityList data-reveal-group="up" />
        </div>
      </Container>
    </Section>
  );
}
