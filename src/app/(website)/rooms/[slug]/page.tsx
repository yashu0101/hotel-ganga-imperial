import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ViewTransition } from "react";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import BreadcrumbJsonLd from "@/components/layout/BreadcrumbJsonLd";
import { FACILITIES } from "@/components/home/Facilities";
import { PageCrumbs, pageTitleClass } from "@/components/layout/PageIntro";
import RoomAmenities from "@/components/rooms/RoomAmenities";
import RoomGallery from "@/components/rooms/RoomGallery";
import RoomInvite from "@/components/rooms/RoomInvite";
import RoomRequestPanel from "@/components/rooms/RoomRequestPanel";
import { roomPhotoTransition } from "@/components/rooms/RoomRow";
import { RoomRate, roomImageLabel } from "@/components/rooms/RoomRate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { Container } from "@/components/ui/section";
import { getRooms, getSettings } from "@/lib/db";
import { roomFacts } from "@/lib/hotel-content";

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

// Section headings and label/value rows. The hall pages (banquet/halls/[slug]) use the same heading class: keep them
// in step.
const sectionHeading = "mb-4 text-2xl";
const factRow =
  "grid grid-cols-[minmax(8.75rem,13.75rem)_minmax(0,1fr)] items-baseline gap-x-4 border-b py-3 max-sm:grid-cols-1 max-sm:gap-1";

/**
 * A room's page (docs/superpowers/specs/2026-12-19-rooms-editorial-design.md): the breadcrumb and the room's photos,
 * then its name and description beside the request panel, then what it includes, the hotel around it and the
 * house rules; other rooms on the band; a closing night band in place of the footer's invitation.
 *
 * From 981px the panel stays in view in the right column while the left one scrolls; below that it follows the
 * description. The name, tagline and description rise in turn as the page opens; the sections below reveal as they
 * scroll into view.
 */
export default async function RoomDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { rooms, room } = await roomFor(slug);
  if (!room) notFound();
  // An address the room had before staff changed it: send guests (and search engines) to the current one.
  if (room.slug !== slug) permanentRedirect("/rooms/" + room.slug);
  const info = await getSettings();
  const facts = roomFacts(room);
  const included = [...room.inRoom, ...room.services];
  const others = rooms.filter(r => r.slug !== room.slug).slice(0, 3);
  const reserve = { href: "/book?room=" + encodeURIComponent(room.slug), label: "Request this room" };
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
    <InteriorShell
      reserve={reserve}
      whatsappText={`Hello, I'd like to ask about the ${room.name}.`}
      footerInvite={false}
    >
      <BreadcrumbJsonLd
        items={[
          { name: "Rooms", path: "/rooms" },
          { name: room.name, path: "/rooms/" + room.slug },
        ]}
      />
      <Container className="pt-8 max-md:pt-6">
        <PageCrumbs title={room.name} crumbs={[{ name: "Rooms", href: "/rooms" }]} className="m-enter-fade" />
        <RoomGallery room={room} className="mt-2" />
      </Container>

      <Container className="pt-12 pb-section max-md:pt-8">
        <div className="grid gap-x-16 gap-y-10 min-[981px]:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)] min-[981px]:[grid-template-areas:'intro_panel''rest_panel']">
          <div className="grid content-start gap-4 min-[981px]:[grid-area:intro]">
            <p className="m-enter-fade eyebrow m-0 flex items-center gap-3 text-champagne-deep [--enter-i:1] dark:text-champagne">
              <span aria-hidden="true">✦</span>
              Stay with us
            </p>
            <h1 className={`${pageTitleClass} m-enter m-0 [--enter-i:2]`}>{room.name}</h1>
            {room.tagline && (
              <p className="m-enter m-0 font-heading text-xl text-champagne-deep italic [--enter-i:3] dark:text-champagne">
                {room.tagline}
              </p>
            )}
            <p className="m-enter m-0 max-w-[60ch] text-base text-muted-foreground [--enter-i:4]">{room.text}</p>
            {/* Only the facts the hotel has approved; none yet, so none show. */}
            {facts.length > 0 && (
              <dl
                aria-label="Room facts"
                className="m-enter mt-4 grid grid-cols-2 gap-x-6 gap-y-4 border-y py-5 [--enter-i:5] sm:grid-cols-4"
              >
                {facts.map(([factLabel, value]) => (
                  <div key={factLabel} className="grid gap-1">
                    <dt className="eyebrow text-muted-foreground">{factLabel}</dt>
                    <dd className="m-0 font-heading text-lg">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div className="min-[981px]:[grid-area:panel]">
            <RoomRequestPanel
              room={room}
              responseTime={info.responseTime}
              className="m-enter [--enter-i:3] max-[980px]:max-w-xl min-[981px]:sticky min-[981px]:top-[calc(var(--header-h)+1.5rem)]"
            />
          </div>

          <div className="grid content-start gap-16 pt-4 max-md:gap-12 min-[981px]:[grid-area:rest]">
            {included.length > 0 && (
              <section id="included" aria-labelledby="included-heading">
                <h2 id="included-heading" className={sectionHeading} data-reveal="up">
                  In the room
                </h2>
                <RoomAmenities items={included} />
                <p className="mt-4 mb-0 text-sm text-muted-foreground" data-reveal="fade">
                  We confirm exactly what&apos;s included for your dates when we send your quote.
                </p>
              </section>
            )}

            {/* Heading, then its paragraph, drift up in turn, as a section header does. */}
            <section aria-labelledby="hotel-heading" data-reveal="head">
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
              <section aria-labelledby="policies-heading">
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
          </div>
        </div>
      </Container>

      {others.length > 0 && (
        <section aria-labelledby="others-heading" className="bg-band py-section">
          <Container>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4" data-reveal="up">
              <h2 id="others-heading" className="m-0 text-4xl">
                Other rooms
              </h2>
              <Link href="/rooms" className="group inline-flex items-center gap-2 font-label text-sm font-semibold">
                All rooms
                <Icon name="arrow-right" className="m-nudge" />
              </Link>
            </div>
            {/* Three across from 601px. Each rises in turn; hover or focus zooms its photo and nudges its arrow. */}
            <ul className="m-0 grid list-none gap-6 p-0 sm:grid-cols-3" data-reveal-group="up">
              {others.map(r => {
                const otherLabel = roomImageLabel(r);
                return (
                  <li key={r.slug} className="group">
                    <Link href={"/rooms/" + r.slug} className="grid gap-4 text-foreground no-underline">
                      <span className="relative block aspect-3/2 overflow-hidden bg-background">
                        <ViewTransition name={roomPhotoTransition(r.slug)} share="morph" default="none">
                          <Image
                            src={r.image}
                            alt=""
                            fill
                            sizes="(max-width:600px) 100vw, 33vw"
                            className="m-zoom object-cover"
                          />
                        </ViewTransition>
                        {otherLabel && (
                          <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                            {otherLabel}
                          </Badge>
                        )}
                      </span>
                      <span className="flex items-start justify-between gap-4">
                        <span className="grid gap-1">
                          <span className="font-heading text-2xl transition-colors duration-300 group-hover:text-primary group-focus-within:text-primary">
                            {r.name}
                          </span>
                          <RoomRate room={r} className="text-base" />
                        </span>
                        <Icon
                          name="arrow-right"
                          className="m-nudge mt-2 size-5 text-champagne-deep dark:text-champagne"
                        />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Container>
        </section>
      )}

      <RoomInvite room={room} href={reserve.href} />
    </InteriorShell>
  );
}
