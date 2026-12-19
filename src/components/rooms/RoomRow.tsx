import { ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AirVent,
  Armchair,
  Bath,
  BedDouble,
  BriefcaseBusiness,
  Clock,
  Coffee,
  Diamond,
  Layers,
  Maximize,
  Sofa,
  Tv,
  Wifi,
  Wine,
  type LucideIcon,
} from "lucide-react";
import { RoomRate, roomImageLabel } from "@/components/rooms/RoomRate";
import { Badge } from "@/components/ui/badge";
import Icon from "@/components/ui/icon";
import { amenityIcon, roomPhotos, type AmenityIcon } from "@/lib/rooms";
import type { Room } from "@/lib/types";
import { cn } from "@/lib/utils";

/** How many inclusions a row lists before "+N more" (the rest are on the room's page). */
const MAX_LISTED = 4;

const GLYPHS: Record<AmenityIcon, LucideIcon> = {
  wifi: Wifi,
  air: AirVent,
  tv: Tv,
  desk: BriefcaseBusiness,
  breakfast: Coffee,
  seating: Armchair,
  living: Sofa,
  bath: Bath,
  drink: Wine,
  checkout: Clock,
  bed: BedDouble,
  space: Maximize,
  bedding: Layers,
  // Anything the keywords don't recognise: a neutral mark, never a wrong picture.
  other: Diamond,
};

/** The icon for an inclusion (`amenityIcon()` names it), drawn in strokes of the current colour. Decorative. */
export function AmenityIconGlyph({ name, className }: { name: AmenityIcon; className?: string }) {
  const Glyph = GLYPHS[name];
  return <Glyph aria-hidden="true" strokeWidth={1.5} className={cn("size-4 shrink-0", className)} />;
}

/** The name the room's photo shares with the room page's main photo, so the browser can move one into the other. */
export const roomPhotoTransition = (slug: string) => "room-photo-" + slug;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * One room on /rooms: its photo (7/12) beside its words (5/12), sides swapping on each row from 901px; one column on
 * phones, the photo edge to edge. The name links to the room's page; the photo is a second, mouse-only way there.
 *
 * Motion: the photo unveils and the words rise as the row scrolls into view. Hover or keyboard focus anywhere in the
 * row zooms the photo, crossfades to the room's second photo when it has one (motion.css, block 10), turns the name
 * to the request colour and nudges the arrow. Following a row to its page morphs the photo into the page's main one
 * (a view transition, in browsers that have them).
 */
export default function RoomRow({
  room,
  index,
  total,
  eager = false,
}: {
  room: Room;
  index: number;
  total: number;
  eager?: boolean;
}) {
  const href = "/rooms/" + room.slug;
  const photos = roomPhotos(room);
  const label = roomImageLabel(room);
  const included = [...room.inRoom, ...room.services];
  return (
    <article
      aria-labelledby={"room-" + room.slug}
      className="group grid items-center gap-x-16 gap-y-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-x-12 lg:gap-x-16 md:even:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:[&:nth-child(even)>figure]:order-2"
    >
      <figure data-reveal="unveil" className="relative m-0 max-md:-mx-gutter">
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="relative block aspect-3/2 overflow-hidden bg-band"
        >
          <ViewTransition name={roomPhotoTransition(room.slug)} share="morph" default="none">
            <Image
              src={room.image}
              alt=""
              fill
              sizes="(max-width:900px) 100vw, 60vw"
              loading={eager ? "eager" : "lazy"}
              className="m-zoom object-cover"
            />
          </ViewTransition>
          {photos[1] && (
            <Image
              src={photos[1].src}
              alt=""
              fill
              sizes="(max-width:900px) 100vw, 60vw"
              className="room-row-alt m-zoom object-cover opacity-0"
            />
          )}
        </Link>
        {label && (
          <Badge variant="overlay" className="absolute bottom-3 left-3 z-1 max-md:left-gutter">
            {label}
          </Badge>
        )}
        {photos.length > 1 && (
          <Badge variant="overlay" className="absolute right-3 bottom-3 z-1 max-md:right-gutter">
            {photos.length} photos
          </Badge>
        )}
      </figure>
      <div data-reveal="up" className="min-w-0">
        <p
          aria-hidden="true"
          className="num m-0 mb-4 font-label text-xs font-semibold tracking-[0.14em] text-champagne-deep dark:text-champagne"
        >
          {pad(index + 1)} / {pad(total)}
        </p>
        <h3 id={"room-" + room.slug} className="m-0 font-heading text-5xl font-normal tracking-[-0.015em]">
          <Link
            href={href}
            className="text-foreground no-underline transition-colors duration-300 group-focus-within:text-primary group-hover:text-primary"
          >
            {room.name}
          </Link>
        </h3>
        {room.tagline && (
          <p className="room-tagline m-0 mt-2 font-heading text-lg text-champagne-deep italic dark:text-champagne">
            {room.tagline}
          </p>
        )}
        {room.text && <p className="m-0 mt-5 text-muted-foreground">{room.text}</p>}
        {included.length > 0 && (
          <>
            {/* The first few on one ruled line, as the mockup has them; the rest are on the room's page. */}
            <ul
              className="mt-6 flex list-none flex-wrap items-center gap-x-5 gap-y-3 border-y p-0 py-4 text-sm"
              aria-label={"Included in the " + room.name}
            >
              {included.slice(0, MAX_LISTED).map((item, i) => (
                <li key={i + "-" + item} className="inline-flex items-center gap-2">
                  <AmenityIconGlyph name={amenityIcon(item)} className="text-champagne-deep dark:text-champagne" />
                  {item}
                </li>
              ))}
              {included.length > MAX_LISTED && (
                <li>
                  <Link className="text-sm" href={href + "#included"}>
                    +{included.length - MAX_LISTED} more<span className="sr-only"> in the {room.name}</span>
                  </Link>
                </li>
              )}
            </ul>
          </>
        )}
        {/* The rate on the left; on the right the way to the room's page, and the quick request under it. */}
        <div
          className={cn(
            "flex flex-wrap items-end justify-between gap-x-7 gap-y-5 max-sm:flex-col max-sm:items-start",
            included.length > 0 ? "mt-6" : "mt-6 border-t pt-6",
          )}
        >
          <RoomRate room={room} className="text-3xl [&_.num]:font-heading" />
          <div className="flex flex-col items-end gap-3 max-sm:items-start">
            <Link
              href={href}
              className="inline-flex items-center gap-3 border-b border-current pb-1.5 font-label text-xs font-semibold tracking-[0.14em] text-foreground uppercase no-underline transition-colors duration-300 hover:text-primary"
            >
              Explore the room<span className="sr-only">: {room.name}</span>
              <Icon name="arrow-right" className="m-nudge size-4" />
            </Link>
            <Link
              href={"/book?room=" + encodeURIComponent(room.slug)}
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground"
            >
              or request it now<span className="sr-only">: the {room.name}</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
