import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import ContactActions from "@/components/ContactActions";
import { FACILITIES } from "@/components/Facilities";
import { RoomCard, RoomRate, roomImageLabel } from "@/components/Rooms";
import { getRooms, getSettings } from "@/lib/db";
import { roomFacts } from "@/lib/hotel-content";
import { REQUEST_COPY, replyPromise } from "@/lib/request-copy";

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getRooms()).filter(r => !r.hidden).map(r => ({ slug: r.slug }));
}

/** Visible rooms, and the one at this address: its current slug, or one it had before staff changed it. */
async function roomFor(slug: string) {
  const rooms = (await getRooms()).filter(r => !r.hidden);
  const room = rooms.find(r => r.slug === slug) ?? rooms.find(r => r.previousSlugs?.includes(slug));
  return { rooms, room };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { room } = await roomFor(slug);
  return {
    title: (room?.name || "Room") + " in Sarnath, Varanasi | Hotel Ganga Imperial",
    description: room?.text,
    ...canonical("/rooms/" + (room?.slug || slug)),
  };
}

/** "A, B and C". */
const listed = (items: readonly string[]) =>
  items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];

export default async function RoomDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { rooms, room } = await roomFor(slug);
  if (!room) notFound();
  // An address the room had before staff changed it: send guests (and search engines) to the current one.
  if (room.slug !== slug) permanentRedirect("/rooms/" + room.slug);
  const info = await getSettings();
  const facts = roomFacts(room);
  const chips = [room.size, room.bed, room.occupancy].map(f => f?.trim()).filter(Boolean) as string[];
  const included = [...room.inRoom, ...room.services];
  const others = rooms.filter(r => r.slug !== room.slug).slice(0, 3);
  const reserve = { href: "/book?room=" + encodeURIComponent(room.slug), label: "Request this room" };
  const label = roomImageLabel(room);
  const reply = replyPromise(info.responseTime);
  const policies = (
    [
      ["Check-in", info.checkIn],
      ["Check-out", info.checkOut],
      ["Children and extra beds", info.children],
      ["Cancellation", info.cancellation],
      ["Identification", info.identification],
    ] as const
  ).filter(([, value]) => value.trim());

  return (
    <InteriorShell reserve={reserve} whatsappText={`Hello, I'd like to ask about the ${room.name}.`}>
      <BreadcrumbJsonLd
        items={[
          { name: "Rooms", path: "/rooms" },
          { name: room.name, path: "/rooms/" + room.slug },
        ]}
      />
      <div className="wrap room-detail">
        <nav className="crumbs" aria-label="Breadcrumb">
          <ol>
            <li>
              <Link href="/">Home</Link>
            </li>
            <li>
              <Link href="/rooms">Rooms</Link>
            </li>
            <li aria-current="page">{room.name}</li>
          </ol>
        </nav>

        <div className="room-detail-grid">
          <figure className="room-detail-photo">
            {/* The chip sits on the photo itself, so it never covers the caption when that moves below on phones. */}
            <div className="photo">
              <Image
                src={room.image}
                alt={room.sample ? "Representative imagery for " + room.name : room.name}
                width={1000}
                height={750}
                sizes="(max-width:900px) 100vw, 58vw"
                preload
                loading="eager"
              />
              {label && <span className="chip">{label}</span>}
            </div>
            {room.sample && <figcaption>Your room&apos;s layout and furnishings may differ.</figcaption>}
          </figure>

          <div className="room-summary">
            <h1>{room.name}</h1>
            <p className="room-summary-text">{room.text}</p>
            {chips.length > 0 && (
              <ul className="fact-chips" aria-label="Room facts">
                {chips.map(chip => (
                  <li key={chip}>{chip}</li>
                ))}
              </ul>
            )}
            <RoomRate room={room} className="room-rate room-summary-rate" />
            <div className="actions">
              <Link className="btn btn-solid" href={reserve.href} data-reserve-cta>
                Request this room
              </Link>
            </div>
            <ContactActions message={`Hello, I'd like to ask about the ${room.name}.`} />
            <p className="note">
              {REQUEST_COPY.notHeld}
              {reply && " " + reply + "."}
            </p>
          </div>
        </div>

        {included.length > 0 && (
          <section className="room-section" id="included" aria-labelledby="included-heading">
            <h2 id="included-heading">In the room</h2>
            <ul className="included-list">
              {included.map((item, i) => (
                <li key={i + "-" + item}>{item}</li>
              ))}
            </ul>
            <p className="note">Your quote confirms what&apos;s included for your dates and rate.</p>
          </section>
        )}

        {facts.length > 0 && (
          <section className="room-section" aria-labelledby="facts-heading">
            <h2 id="facts-heading">Room facts</h2>
            <dl className="fact-grid">
              {facts.map(([factLabel, value]) => (
                <div key={factLabel}>
                  <dt>{factLabel}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section className="room-section" aria-labelledby="hotel-heading">
          <h2 id="hotel-heading">Around the hotel</h2>
          <p>
            The hotel has a {listed(FACILITIES.map(f => f.label[0].toLowerCase() + f.label.slice(1)))}.{" "}
            <Link href="/#facilities">See the facilities</Link>
          </p>
        </section>

        {policies.length > 0 && (
          <section className="room-section" aria-labelledby="policies-heading">
            <h2 id="policies-heading">Good to know</h2>
            <dl className="policy-list">
              {policies.map(([policy, value]) => (
                <div key={policy}>
                  <dt>{policy}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <Link className="text-link" href="/guest-information">
              All policies and FAQs
            </Link>
          </section>
        )}

        {others.length > 0 && (
          <section className="room-section" aria-labelledby="others-heading">
            <h2 id="others-heading">Other rooms</h2>
            <div className="other-rooms">
              {others.map(r => (
                <RoomCard key={r.slug} room={r} compact />
              ))}
            </div>
          </section>
        )}
      </div>
    </InteriorShell>
  );
}
