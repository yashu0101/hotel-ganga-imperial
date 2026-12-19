import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import BreadcrumbJsonLd from "@/components/layout/BreadcrumbJsonLd";
import ContactActions from "@/components/layout/ContactActions";
import { FACILITIES } from "@/components/home/Facilities";
import { IntroFrame, PageCrumbs, pageTitleClass } from "@/components/layout/PageIntro";
import { RoomCard, RoomRate, roomImageLabel } from "@/components/rooms/Rooms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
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
  // Not found here too, so the 404 page's own title and description are used instead of a placeholder.
  if (!room) notFound();
  return {
    title: room.name + " in Sarnath, Varanasi | Hotel Ganga Imperial",
    description: room.text,
    ...canonical("/rooms/" + room.slug),
  };
}

/** "A, B and C". */
const listed = (items: readonly string[]) =>
  items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];

// Section headings, ruled bullet lists and label/value rows. The hall pages (banquet/halls/[slug]) use the
// same heading and bullet classes: keep them in step.
const sectionHeading = "mb-4 text-2xl";
/** An item of a ruled bullet list: a line under each, the text hanging beside a small diamond. */
const bulletItem =
  "grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 border-b py-2 break-inside-avoid before:size-1.25 before:-translate-y-[0.2em] before:rotate-45 before:bg-brand before:content-['']";
const factRow =
  "grid grid-cols-[minmax(8.75rem,13.75rem)_minmax(0,1fr)] items-baseline gap-x-4 border-b py-3 max-sm:grid-cols-1 max-sm:gap-1";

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
      <IntroFrame>
        <PageCrumbs title={room.name} crumbs={[{ name: "Rooms", href: "/rooms" }]} className="m-enter-fade" />

        <div className="grid items-start gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-12">
          {/* `room-detail-photo` is a test hook. Motion: the photo (and its caption) unveils from the bottom edge as
              the page opens, then drifts gently against the scroll. */}
          <figure className="room-detail-photo relative m-0 m-enter-unveil">
            {/* The label sits on the photo itself, so it never covers the caption when that moves below on phones. */}
            <div className="relative aspect-4/3 overflow-clip rounded-sm bg-band">
              <Image
                src={room.image}
                alt={room.sample ? "Representative photo for the " + room.name : room.name}
                width={1000}
                height={750}
                sizes="(max-width:900px) 100vw, 58vw"
                preload
                loading="eager"
                className="m-parallax size-full object-cover"
              />
              {label && (
                <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                  {label}
                </Badge>
              )}
            </div>
            {room.sample && (
              // The same overlay label as the one on the left, wrapping when the photo is narrow; on phones a plain
              // caption under the photo.
              <Badge
                asChild
                variant="overlay"
                className="absolute right-3 bottom-3 z-1 max-w-1/2 justify-end text-right whitespace-normal max-sm:static max-sm:mt-2 max-sm:max-w-none max-sm:justify-start max-sm:bg-transparent max-sm:p-0 max-sm:text-left max-sm:font-normal max-sm:text-muted-foreground"
              >
                <figcaption>Your room&apos;s layout and furnishings may differ.</figcaption>
              </Badge>
            )}
          </figure>

          {/* The summary rises in reading order beside the photo: name, description, facts, rate, actions, note. */}
          <div className="grid content-start gap-4">
            <h1 className={`${pageTitleClass} m-enter [--enter-i:1]`}>{room.name}</h1>
            <p className="m-enter m-0 text-base text-muted-foreground [--enter-i:2]">{room.text}</p>
            {chips.length > 0 && (
              <ul className="m-enter flex list-none flex-wrap gap-2 [--enter-i:3]" aria-label="Room facts">
                {chips.map(chip => (
                  <Badge asChild variant="fact" key={chip}>
                    <li>{chip}</li>
                  </Badge>
                ))}
              </ul>
            )}
            <RoomRate room={room} className="m-enter border-t pt-4 text-xl [--enter-i:4]" />
            {/* One group: the request button on its own line, then Call and WhatsApp; all full width on phones. */}
            <div className="m-enter flex flex-col items-start gap-3 [--enter-i:5] max-sm:items-stretch">
              <Button asChild>
                <Link href={reserve.href} data-reserve-cta>
                  Request this room
                </Link>
              </Button>
              <ContactActions message={`Hello, I'd like to ask about the ${room.name}.`} />
            </div>
            <p className="m-enter-fade m-0 text-sm text-muted-foreground [--enter-i:6]">
              {REQUEST_COPY.notHeld}
              {reply && " " + reply + "."}
            </p>
          </div>
        </div>
      </IntroFrame>

      <Container className="flex flex-col gap-16 pt-12 pb-section max-md:gap-12">
        {included.length > 0 && (
          // Reading-width sections stop at 896px (they were 880px); "Other rooms" uses the full page width.
          // Motion: the heading rises, then each inclusion in reading order; the note fades in after them.
          <section className="max-w-4xl" id="included" aria-labelledby="included-heading">
            <h2 id="included-heading" className={sectionHeading} data-reveal="up">
              In the room
            </h2>
            <ul className="list-none gap-x-6 sm:columns-2" data-reveal-group="up">
              {included.map((item, i) => (
                <li key={i + "-" + item} className={bulletItem}>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 mb-0 text-sm text-muted-foreground" data-reveal="fade">
              We confirm exactly what&apos;s included for your dates when we send your quote.
            </p>
          </section>
        )}

        {facts.length > 0 && (
          <section className="max-w-4xl" aria-labelledby="facts-heading">
            <h2 id="facts-heading" className={sectionHeading} data-reveal="up">
              Room facts
            </h2>
            <dl className="border-t" data-reveal-group="up">
              {facts.map(([factLabel, value]) => (
                <div key={factLabel} className={factRow}>
                  <dt className="font-label font-semibold text-muted-foreground">{factLabel}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Heading, then its paragraph, drift up in turn, as a section header does. */}
        <section className="max-w-4xl" aria-labelledby="hotel-heading" data-reveal="head">
          <h2 id="hotel-heading" className={sectionHeading}>
            Around the hotel
          </h2>
          <p className="mb-0">
            {/* A list, not "We have a …": the items mix the restaurant with Wi-Fi and banquet halls. */}
            Also at Hotel Ganga Imperial:{" "}
            {listed(
              FACILITIES.map(f => ("inline" in f ? f.inline : f.label[0].toLowerCase() + f.label.slice(1))),
            )}. <Link href="/#services">See the services</Link>
          </p>
        </section>

        {policies.length > 0 && (
          <section className="max-w-4xl" aria-labelledby="policies-heading">
            <h2 id="policies-heading" className={sectionHeading} data-reveal="up">
              Good to know
            </h2>
            <dl className="border-t" data-reveal-group="up">
              {policies.map(([policy, value]) => (
                <div key={policy} className={factRow}>
                  <dt className="font-label font-semibold text-muted-foreground">{policy}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <Button asChild variant="link" className="mt-4" data-reveal="up">
              <Link href="/guest-information">All policies and FAQs</Link>
            </Button>
          </section>
        )}

        {others.length > 0 && (
          <section aria-labelledby="others-heading">
            <h2 id="others-heading" className={sectionHeading} data-reveal="up">
              Other rooms
            </h2>
            {/* Three across from 601px, so no card is left alone on a row. Each card rises in turn (RoomCard has its
                own hover, and no reveal of its own). */}
            <div className="grid gap-6 sm:grid-cols-3" data-reveal-group="up">
              {others.map(r => (
                <RoomCard key={r.slug} room={r} compact />
              ))}
            </div>
          </section>
        )}
      </Container>
    </InteriorShell>
  );
}
