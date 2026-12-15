import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { ILLUSTRATION_IMAGES } from "@/lib/config";
import { rateParts, roomGstLabel } from "@/lib/reservation";
import { REQUEST_COPY } from "@/lib/request-copy";
import type { Room } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_LISTED = 6;
const COUNTS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** The disclosure a sample room image carries, wherever it appears. */
export function roomImageLabel(room: Pick<Room, "image" | "sample">) {
  if (!room.sample) return "";
  return ILLUSTRATION_IMAGES.includes(room.image) ? "Room illustration" : "Representative photo";
}

/** Approved facts as chips (size, bed, occupancy). Unknown facts ("") are left out. */
function factChips(room: Room) {
  return [room.size, room.bed, room.occupancy].map(fact => fact?.trim()).filter(Boolean) as string[];
}

/**
 * A room's rate block: each rate on its own line, then "per night + 5% GST" (and "Sample rate" until approved).
 * `className` styles the block; the price takes its font size (default text-lg, e.g. "text-xl" for a room page).
 * `level` (room cards) keeps two lines for the price from 601px up, so cards side by side have their rate and the
 * line above it at the same height whether a room has one rate or two. `room-rate` stays as a test hook.
 */
export function RoomRate({ room, className, level = false }: { room: Room; className?: string; level?: boolean }) {
  const parts = rateParts(room);
  const price = cn("m-0 grid text-[length:inherit] leading-[1.35]", level && "sm:min-h-[2lh] sm:content-end");
  return (
    <div className={cn("room-rate text-lg", level && "@container", className)}>
      {parts.length ? (
        <>
          <p className={cn("num", price)}>
            {parts.map(part => (
              <span key={part}>{part}</span>
            ))}
          </p>
          {/* min-h-6: the "Sample rate" badge doesn't make this line taller than in the next card. In a card
              narrower than "per night + 5% GST  Sample rate" (~215px) the badge wraps, so every card keeps two lines. */}
          <small
            className={cn(
              "flex min-h-6 flex-wrap content-start items-center gap-x-2 gap-y-1 text-xs text-muted-foreground",
              level && "sm:@max-[13.5rem]:min-h-12",
            )}
          >
            {REQUEST_COPY.perNight(roomGstLabel(room))}
            {room.sampleRate && <Badge variant="sample">Sample rate</Badge>}
          </small>
        </>
      ) : (
        <p className={price}>Rate on request</p>
      )}
    </div>
  );
}

/**
 * One room, as the home page, /rooms and "Other rooms" show it. Hover or keyboard focus anywhere in the card lifts
 * it and warms its border to brass, slowly zooms the photo inside its frame and draws a brass line under the photo
 * (motion.css, section 4). Its scroll reveal comes from the grid it sits in, never from the card itself.
 */
export function RoomCard({
  room,
  eager = false,
  compact = false,
}: {
  room: Room;
  eager?: boolean;
  /** "Other rooms" on a room page: photo, name, rate and the details link only. A row (photo beside it) on phones. */
  compact?: boolean;
}) {
  const label = roomImageLabel(room);
  const included = [...room.services, ...room.inRoom];
  const chips = factChips(room);
  return (
    <article className="group flex" aria-labelledby={"room-" + room.slug}>
      <Card
        className={cn(
          "m-lift flex-1 gap-0 overflow-hidden py-0",
          compact && "max-sm:grid max-sm:grid-cols-[112px_minmax(0,1fr)] max-sm:items-start max-sm:gap-4 max-sm:p-4",
        )}
      >
        {/* The frame clips the zooming photo. In a compact row on phones the label is a caption under the photo,
            so the brass line (which runs along the frame's foot) is left out there rather than underline it. */}
        <figure className={cn("m-rule relative m-0 overflow-hidden", compact && label && "max-sm:after:hidden")}>
          <Image
            src={room.image}
            alt={room.sample ? "Representative imagery for " + room.name : room.name}
            width={720}
            height={480}
            sizes={compact ? "(max-width:600px) 112px, 33vw" : "(max-width:600px) 100vw, 50vw"}
            loading={eager ? "eager" : "lazy"}
            className={cn("m-zoom aspect-3/2 h-auto w-full bg-band object-cover", compact && "max-sm:aspect-4/3")}
          />
          {label && (
            <Badge
              variant="overlay"
              className={cn(
                "absolute bottom-3 left-3 z-1",
                // A 112px photo has no room for the label: it sits under the photo as a caption instead.
                compact &&
                  "max-sm:static max-sm:mt-2 max-sm:bg-transparent max-sm:p-0 max-sm:whitespace-normal max-sm:text-muted-foreground",
              )}
            >
              {label}
            </Badge>
          )}
        </figure>
        <CardContent className={cn("flex flex-1 flex-col gap-4 p-6 max-sm:p-4", compact && "p-4 max-sm:p-0")}>
          <h3 id={"room-" + room.slug} className={compact ? "text-lg" : "text-xl"}>
            {room.name}
          </h3>
          {!compact && <p className="m-0 text-sm text-muted-foreground">{room.text}</p>}
          {!compact && chips.length > 0 && (
            <ul className="flex list-none flex-wrap gap-2" aria-label="Room facts">
              {chips.map(chip => (
                <Badge asChild variant="fact" key={chip}>
                  <li>{chip}</li>
                </Badge>
              ))}
            </ul>
          )}
          {!compact && included.length > 0 && (
            <div>
              <h4 className="mb-2 font-sans text-xs leading-[1.3] font-bold text-muted-foreground">Included</h4>
              <ul className="flex list-none flex-wrap gap-x-4 gap-y-1 text-sm">
                {included.slice(0, MAX_LISTED).map((item, i) => (
                  <li
                    key={i + "-" + item}
                    className="before:mr-2 before:inline-block before:size-1.25 before:rotate-45 before:bg-brand before:align-[0.2em]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
              {included.length > MAX_LISTED && (
                <Link className="mt-1 inline-block text-sm leading-6" href={"/rooms/" + room.slug + "#included"}>
                  +{included.length - MAX_LISTED} more<span className="sr-only"> in the {room.name}</span>
                </Link>
              )}
            </div>
          )}
          <div className="mt-auto flex flex-col gap-4">
            <RoomRate room={room} level className={cn("border-t pt-4", compact && "text-base")} />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:gap-x-6">
              {!compact && (
                <Button asChild variant="outline" className="max-xs:px-4">
                  <Link href={"/book?room=" + encodeURIComponent(room.slug)}>
                    Request this room<span className="sr-only">: {room.name}</span>
                  </Link>
                </Button>
              )}
              <Button asChild variant="link">
                <Link href={"/rooms/" + room.slug}>
                  Room details<span className="sr-only"> for the {room.name}</span>
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </article>
  );
}

/** Every visible room. On the home page it is a section with its heading; /rooms supplies its own h1. */
export default function Rooms({ rooms, home = false }: { rooms: Room[]; home?: boolean }) {
  const count = COUNTS[rooms.length] ?? String(rooms.length);
  return (
    <Section band={home} id="rooms" aria-labelledby="rooms-heading">
      <Container>
        {home ? (
          <SectionHeader>
            <h2 id="rooms-heading">{rooms.length > 1 ? `${count} ways to stay` : "Our rooms"}</h2>
            <p>{REQUEST_COPY.ratesNote}</p>
          </SectionHeader>
        ) : (
          <h2 id="rooms-heading" className="sr-only">
            Our rooms
          </h2>
        )}
        {/* The cards drift up in reading order and each photo settles in its frame as its card arrives
            (m-room-grid, motion.css section 6). Not an unveil: a card is taller than the part of it on screen when
            it starts, so a clip from its foot would leave a blank gap. */}
        <div data-reveal-group="up" className="m-room-grid grid gap-6 sm:grid-cols-2 md:gap-8">
          {rooms.map((room, i) => (
            <RoomCard key={room.slug} room={room} eager={!home && i < 2} />
          ))}
        </div>
      </Container>
    </Section>
  );
}
