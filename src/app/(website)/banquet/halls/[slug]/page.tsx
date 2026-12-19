import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import BreadcrumbJsonLd from "@/components/layout/BreadcrumbJsonLd";
import NightOpening, { OpeningPrint } from "@/components/layout/NightOpening";
import { PageCrumbs } from "@/components/layout/PageIntro";
import BookingWays from "@/components/booking/BookingWays";
import HallEnquiryPanel from "@/components/banquet/HallEnquiryPanel";
import HallPlate from "@/components/banquet/HallPlate";
import { ARROW_LINK } from "@/components/banquet/HallRow";
import VenueGrid from "@/components/banquet/VenueGrid";
import Icon from "@/components/ui/icon";
import { Container } from "@/components/ui/section";
import { getHallBySlug, getHalls, getSettings } from "@/lib/db";
import { hallFacts, hallTitle } from "@/lib/hotel-content";
import { cn } from "@/lib/utils";

// Built for the halls on the website at build time; a hall staff add later is rendered on its first visit.
export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getHalls()).filter(h => h.active).map(h => ({ slug: h.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hall = await getHallBySlug(slug);
  // Not found here too, so the 404 page's own title and description are used instead of a placeholder.
  if (!hall) notFound();
  const facts = [hall.location, hall.capacity].map(f => f.trim()).filter(Boolean);
  return {
    title: hallTitle(hall.name) + ", Sarnath | Hotel Ganga Imperial",
    // "Trisul banquet hall at Hotel Ganga Imperial, Sarnath. Fourth floor. Up to 300 guests. Send your date …"
    description:
      [`${hallTitle(hall.name)} at Hotel Ganga Imperial, Sarnath`, ...facts].join(". ") +
      ". Send your date and guest count for availability and a quote.",
    ...canonical("/banquet/halls/" + slug),
  };
}

// The same section headings as the room pages (src/app/(website)/rooms/[slug]/page.tsx): keep them in step.
const sectionHeading = "mb-4 text-2xl";

/**
 * A hall's page, laid out as a room's page is (docs/superpowers/specs/2026-12-19-rooms-editorial-design.md): the
 * night opening (as /banquet's) with the breadcrumb, the name, description and facts, and the hall's photo in its
 * frame at its own size (it is small and representative, so not a gallery yet); then what the hall suits and has
 * beside the enquiry panel; the other halls on the band; a closing night band in place of the footer's invitation.
 *
 * From 981px the panel stays in view in the right column while the left one scrolls; below that it comes first.
 */
export default async function HallDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Only halls on the website have a page: one switched off (or never added) is not found.
  const halls = (await getHalls()).filter(h => h.active);
  const hall = halls.find(h => h.slug === slug);
  if (!hall) notFound();
  const info = await getSettings();
  const facts = hallFacts(hall);
  const others = halls.filter(h => h.id !== hall.id).slice(0, 3);
  const reserve = {
    href: "/book?type=banquet&hall=" + encodeURIComponent(hall.slug),
    label: "Enquire about this hall",
  };
  const whatsappText = `Hello, I'd like to ask about the ${hallTitle(hall.name)} at Hotel Ganga Imperial.`;
  const lists = (
    [
      ["Ideal for", hall.idealFor],
      ["Seating styles", hall.seating],
      ["Hall features", hall.features],
    ] as const
  ).filter(([, items]) => items.length);

  return (
    <InteriorShell overlay reserve={reserve} whatsappText={whatsappText} footerInvite={false}>
      <BreadcrumbJsonLd
        items={[
          { name: "Banquet", path: "/banquet" },
          { name: hall.name, path: "/banquet/halls/" + hall.slug },
        ]}
      />
      <NightOpening
        titleId="hall-title"
        crumbs={
          <PageCrumbs
            title={hall.name}
            crumbs={[{ name: "Banquet", href: "/banquet" }]}
            className="m-enter-fade mb-8"
          />
        }
        eyebrow="Celebrate with us"
        title={[hall.name]}
        lede={hall.description}
        aside={
          <OpeningPrint
            src={hall.image}
            alt={hall.sample ? "Representative photo of a banquet hall laid for dinner" : hallTitle(hall.name)}
            label={hall.sample ? "Representative photo" : ""}
          />
        }
      >
        {/* Only the facts the hotel has given (an unknown area is left out). */}
        {facts.length > 0 && (
          <dl
            aria-label="Hall facts"
            className="m-enter mt-8 mb-0 flex flex-wrap gap-x-12 gap-y-4 border-y py-5 [--enter-i:4]"
          >
            {facts.map(([label, value]) => (
              <div key={label} className="grid gap-1">
                <dt className="eyebrow text-muted-foreground">{label}</dt>
                <dd className="m-0 font-heading text-xl">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </NightOpening>

      <Container className="py-section">
        <div className="grid gap-x-16 gap-y-12 min-[981px]:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
          <div className="min-[981px]:order-2">
            <HallEnquiryPanel
              hall={hall}
              href={reserve.href}
              responseTime={info.responseTime}
              className="max-[980px]:max-w-xl min-[981px]:sticky min-[981px]:top-[calc(var(--header-h)+1.5rem)]"
            />
          </div>

          <div id="details" className="grid content-start gap-16 max-md:gap-12">
            {lists.map(([title, items], i) => (
              <section key={title} aria-labelledby={"hall-list-" + i}>
                <h2 id={"hall-list-" + i} className={sectionHeading} data-reveal="up">
                  {title}
                </h2>
                <VenueGrid items={[...items]} />
              </section>
            ))}

            {/* Heading, then its paragraph and link, drift up in turn, as a section header does. */}
            <section aria-labelledby="packages-heading" data-reveal="head">
              <h2 id="packages-heading" className={sectionHeading}>
                Banquet packages
              </h2>
              <p className="mt-0 mb-5 max-w-[60ch]">
                Choose a package that suits your guest count as a starting point, and we will go through the details
                with you.
              </p>
              <Link href="/banquet/packages" className={ARROW_LINK}>
                Compare banquet packages
                <Icon name="arrow-right" className="m-nudge size-4" />
              </Link>
            </section>
          </div>
        </div>
      </Container>

      {others.length > 0 && (
        <section aria-labelledby="others-heading" className="bg-band py-section">
          <Container>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4" data-reveal="up">
              <h2 id="others-heading" className="m-0 text-4xl">
                {others.length > 1 ? "Other halls" : "Our other hall"}
              </h2>
              <Link
                href="/banquet#halls"
                className="group inline-flex items-center gap-2 font-label text-sm font-semibold"
              >
                All halls
                <Icon name="arrow-right" className="m-nudge" />
              </Link>
            </div>
            {/* Two or three across from 601px. Each rises in turn; hover or focus zooms its picture and nudges its
                arrow. A hall without a real photo shows its plate. */}
            <ul
              className={cn("m-0 grid list-none gap-6 p-0", others.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2")}
              data-reveal-group="up"
            >
              {others.map(h => (
                <li key={h.id} className="group">
                  <Link href={"/banquet/halls/" + h.slug} className="grid gap-4 text-foreground no-underline">
                    <span className="relative block overflow-hidden bg-background">
                      {h.sample ? (
                        <HallPlate hall={h} className="[&_.num]:text-[clamp(3.5rem,7vw,5.5rem)]" />
                      ) : (
                        <span className="relative block aspect-3/2">
                          <Image
                            src={h.image}
                            alt=""
                            fill
                            sizes="(max-width:600px) 100vw, 33vw"
                            className="m-zoom object-cover"
                          />
                        </span>
                      )}
                    </span>
                    <span className="flex items-start justify-between gap-4">
                      <span className="grid gap-1">
                        <span className="font-heading text-2xl transition-colors duration-300 group-focus-within:text-primary group-hover:text-primary">
                          {h.name}
                        </span>
                        {h.capacity && <span className="text-base text-muted-foreground">{h.capacity}</span>}
                      </span>
                      <Icon
                        name="arrow-right"
                        className="m-nudge mt-2 size-5 text-champagne-deep dark:text-champagne"
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <BookingWays
        eyebrow="Your celebration in Sarnath"
        heading={`Tell us your date. We'll reply with a quote for the ${hall.name}.`}
        lead="Choose whichever way suits you. We will check availability for your date and reply with a quote."
        ready={["The date of your event", "Your approximate number of guests", "The occasion"]}
        request={{ href: reserve.href, label: "Enquire about the " + hall.name }}
        whatsappText={whatsappText}
        note="Nothing is reserved until we have agreed the details with you, and nothing is paid online."
      />
    </InteriorShell>
  );
}
