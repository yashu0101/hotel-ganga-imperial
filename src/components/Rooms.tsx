import Image from "next/image";
import Link from "next/link";
import { ILLUSTRATION_IMAGES } from "@/lib/config";
import { rateParts } from "@/lib/reservation";
import { REQUEST_COPY } from "@/lib/request-copy";
import type { Room } from "@/lib/types";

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

/** A room's rate block: each rate on its own line, then "per night + GST" (or "Sample rate" until approved). */
export function RoomRate({ room, className = "room-rate" }: { room: Room; className?: string }) {
  const parts = rateParts(room);
  return (
    <div className={className}>
      {parts.length ? (
        <>
          <p className="num">
            {parts.map(part => (
              <span key={part}>{part}</span>
            ))}
          </p>
          <small>
            {REQUEST_COPY.perNight}
            {room.sampleRate && <span className="sample-label">Sample rate</span>}
          </small>
        </>
      ) : (
        <p>Rate on request</p>
      )}
    </div>
  );
}

/** One room, as the home page, /rooms and "Other rooms" show it. */
export function RoomCard({
  room,
  eager = false,
  compact = false,
}: {
  room: Room;
  eager?: boolean;
  /** "Other rooms" on a room page: photo, name, rate and the details link only. */
  compact?: boolean;
}) {
  const label = roomImageLabel(room);
  const included = [...room.services, ...room.inRoom];
  const chips = factChips(room);
  return (
    <article className={"room-card" + (compact ? " is-compact" : "")} aria-labelledby={"room-" + room.slug}>
      <figure className="room-card-photo photo">
        <Image
          src={room.image}
          alt={room.sample ? "Representative imagery for " + room.name : room.name}
          width={720}
          height={480}
          sizes={compact ? "(max-width:600px) 100vw, 33vw" : "(max-width:900px) 100vw, 50vw"}
          loading={eager ? "eager" : "lazy"}
        />
        {label && <span className="chip">{label}</span>}
      </figure>
      <div className="room-card-body">
        <h3 id={"room-" + room.slug}>{room.name}</h3>
        {!compact && <p className="room-card-text">{room.text}</p>}
        {!compact && chips.length > 0 && (
          <ul className="fact-chips" aria-label="Room facts">
            {chips.map(chip => (
              <li key={chip}>{chip}</li>
            ))}
          </ul>
        )}
        {!compact && included.length > 0 && (
          <div className="room-includes">
            <h4>Included</h4>
            <ul>
              {included.slice(0, MAX_LISTED).map((item, i) => (
                <li key={i + "-" + item}>{item}</li>
              ))}
            </ul>
            {included.length > MAX_LISTED && (
              <Link href={"/rooms/" + room.slug + "#included"}>
                +{included.length - MAX_LISTED} more<span className="sr-only"> in the {room.name}</span>
              </Link>
            )}
          </div>
        )}
        <RoomRate room={room} />
        <div className="room-card-actions">
          {!compact && (
            <Link className="btn btn-line" href={"/book?room=" + encodeURIComponent(room.slug)}>
              Request this room<span className="sr-only">: {room.name}</span>
            </Link>
          )}
          <Link className="text-link" href={"/rooms/" + room.slug}>
            Room details<span className="sr-only"> for the {room.name}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Every visible room. On the home page it is a section with its heading; /rooms supplies its own h1. */
export default function Rooms({ rooms, home = false }: { rooms: Room[]; home?: boolean }) {
  const count = COUNTS[rooms.length] ?? String(rooms.length);
  return (
    <section className={"section rooms" + (home ? " section-band" : "")} id="rooms" aria-labelledby="rooms-heading">
      <div className="wrap">
        {home ? (
          <div className="section-head">
            <h2 id="rooms-heading">{rooms.length > 1 ? `${count} ways to stay` : "Our rooms"}</h2>
            <p>{REQUEST_COPY.ratesNote}</p>
          </div>
        ) : (
          <h2 id="rooms-heading" className="sr-only">
            Our rooms
          </h2>
        )}
        <div className="room-grid">
          {rooms.map((room, i) => (
            <RoomCard key={room.slug} room={room} eager={!home && i < 2} />
          ))}
        </div>
      </div>
    </section>
  );
}
