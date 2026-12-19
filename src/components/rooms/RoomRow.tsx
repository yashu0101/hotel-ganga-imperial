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
import { RoomRate, roomImageLabel } from "@/components/rooms/Rooms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { amenityIcon, roomPhotos, type AmenityIcon } from "@/lib/rooms";
import type { Room } from "@/lib/types";
import { cn } from "@/lib/utils";

/** How many inclusions a row lists before "+N more" (the rest are on the room's page). */
const MAX_LISTED = 6;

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
          className="relative block aspect-4/3 overflow-hidden bg-band"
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
          className="num m-0 mb-4 font-label text-xs font-semibold tracking-[0.14em] text-bronze dark:text-brass"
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
          <p className="room-tagline m-0 mt-2 font-heading text-lg text-bronze italic dark:text-brass">
            {room.tagline}
          </p>
        )}
        {room.text && <p className="m-0 mt-5 text-muted-foreground">{room.text}</p>}
        {included.length > 0 && (
          <>
            <ul
              className="mt-6 grid list-none grid-cols-1 gap-x-6 gap-y-2.5 p-0 text-sm xs:grid-cols-2"
              aria-label={"Included in the " + room.name}
            >
              {included.slice(0, MAX_LISTED).map((item, i) => (
                <li key={i + "-" + item} className="flex items-start gap-2.5">
                  <AmenityIconGlyph name={amenityIcon(item)} className="mt-0.5 text-bronze dark:text-brass" />
                  {item}
                </li>
              ))}
            </ul>
            {included.length > MAX_LISTED && (
              <Link className="mt-2 inline-block text-sm leading-6" href={href + "#included"}>
                +{included.length - MAX_LISTED} more<span className="sr-only"> in the {room.name}</span>
              </Link>
            )}
          </>
        )}
        <RoomRate room={room} className="mt-6 border-t pt-5 text-3xl [&_.num]:font-heading" />
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button asChild variant="outline">
            <Link href={href}>
              Explore the room<span className="sr-only">: {room.name}</span>
              <Icon name="arrow-right" className="m-nudge" />
            </Link>
          </Button>
          <Link
            href={"/book?room=" + encodeURIComponent(room.slug)}
            className="m-sweep text-sm text-muted-foreground hover:text-foreground"
          >
            or request it now<span className="sr-only">: the {room.name}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
