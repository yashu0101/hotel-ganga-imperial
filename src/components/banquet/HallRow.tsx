import Image from "next/image";
import Link from "next/link";
import HallPlate from "@/components/banquet/HallPlate";
import Icon from "@/components/ui/icon";
import VenueIconGlyph from "@/components/ui/venue-icon";
import { hallTitle } from "@/lib/hotel-content";
import type { Hall } from "@/lib/types";
import { venueIcon } from "@/lib/venues";
import { cn } from "@/lib/utils";

/** How many uses and features a row lists before "+N more" (the rest are on the hall's page). */
const MAX_LISTED = 4;

const pad = (n: number) => String(n).padStart(2, "0");

/** The arrow link in the label face, as the room rows have it ("Explore the room →"). */
export const ARROW_LINK =
  "inline-flex items-center gap-3 border-b border-current pb-1.5 font-label text-xs font-semibold tracking-[0.14em] text-foreground uppercase no-underline transition-colors duration-300 hover:text-primary";

/**
 * One hall on /banquet, laid out as a room is on /rooms (RoomRow): its picture (7/12) beside its words (5/12), sides
 * swapping on each row from 901px; one column on phones, the picture edge to edge. The picture is the hall's photo
 * once the hotel has sent a real one; until then a plate with its capacity (HallPlate), since the halls share one
 * representative photo, shown once in the page's opening. The name links to the hall's page; the picture is a second,
 * mouse-only way there.
 *
 * Words: the row's number, the name, its location in italic, the description, its uses and features on one ruled
 * line with icons, then the capacity and the way to the hall's page beside the quick enquiry.
 *
 * Motion: the picture unveils and the words rise as the row scrolls into view. Hover or keyboard focus anywhere in the
 * row zooms the picture, turns the name to the request colour and nudges the arrow.
 */
export default function HallRow({ hall, index, total }: { hall: Hall; index: number; total: number }) {
  const href = "/banquet/halls/" + hall.slug;
  const listed = [...hall.idealFor, ...hall.features];
  return (
    <article
      aria-labelledby={"hall-" + hall.slug}
      className="group grid items-center gap-x-16 gap-y-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-x-12 lg:gap-x-16 md:even:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:[&:nth-child(even)>figure]:order-2"
    >
      <figure data-reveal="unveil" className="relative m-0 max-md:-mx-gutter">
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="relative block overflow-hidden bg-band no-underline"
        >
          {hall.sample ? (
            <HallPlate hall={hall} />
          ) : (
            <span className="relative block aspect-3/2">
              <Image
                src={hall.image}
                alt=""
                fill
                sizes="(max-width:900px) 100vw, 60vw"
                className="m-zoom object-cover"
              />
            </span>
          )}
        </Link>
      </figure>
      <div data-reveal="up" className="min-w-0">
        <p
          aria-hidden="true"
          className="num m-0 mb-4 font-label text-xs font-semibold tracking-[0.14em] text-champagne-deep dark:text-champagne"
        >
          {pad(index + 1)} / {pad(total)}
        </p>
        <h3 id={"hall-" + hall.slug} className="m-0 font-heading text-5xl font-normal tracking-[-0.015em]">
          <Link
            href={href}
            className="text-foreground no-underline transition-colors duration-300 group-focus-within:text-primary group-hover:text-primary"
          >
            {hall.name}
          </Link>
        </h3>
        {hall.location && (
          <p className="m-0 mt-2 font-heading text-lg text-champagne-deep italic dark:text-champagne">
            {hall.location}
          </p>
        )}
        {hall.description && <p className="m-0 mt-5 text-muted-foreground">{hall.description}</p>}
        {listed.length > 0 && (
          <ul
            className="mt-6 flex list-none flex-wrap items-center gap-x-5 gap-y-3 border-y p-0 py-4 text-sm"
            aria-label={hallTitle(hall.name) + " at a glance"}
          >
            {listed.slice(0, MAX_LISTED).map((item, i) => (
              <li key={i + "-" + item} className="inline-flex items-center gap-2">
                <VenueIconGlyph name={venueIcon(item)} className="text-champagne-deep dark:text-champagne" />
                {item}
              </li>
            ))}
            {listed.length > MAX_LISTED && (
              <li>
                <Link className="text-sm" href={href + "#details"}>
                  +{listed.length - MAX_LISTED} more<span className="sr-only"> for the {hall.name}</span>
                </Link>
              </li>
            )}
          </ul>
        )}
        {/* The capacity where a room has its rate, then the way to the hall's page beside the quick enquiry. A
            capacity reads longer than a rate, so the links sit under it rather than beside it. */}
        <div className={cn("grid gap-6", listed.length > 0 ? "mt-6" : "mt-6 border-t pt-6")}>
          {hall.capacity && (
            <div className="grid gap-1">
              <p className="m-0 font-heading text-3xl leading-[1.35]">{hall.capacity}</p>
              <small className="text-xs text-muted-foreground">We confirm numbers and layout for your date</small>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <Link href={href} className={ARROW_LINK}>
              Explore the hall<span className="sr-only">: {hall.name}</span>
              <Icon name="arrow-right" className="m-nudge size-4" />
            </Link>
            <Link
              href={"/book?type=banquet&hall=" + encodeURIComponent(hall.slug)}
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground"
            >
              or enquire now<span className="sr-only"> about the {hall.name}</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
