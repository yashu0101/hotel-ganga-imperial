import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import Icon from "@/components/Icon";
import { IntroFrame, PageCrumbs, pageTitleClass } from "@/components/PageIntro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { getHallBySlug, getHalls } from "@/lib/db";
import { SITE_CONFIG } from "@/lib/config";
import { telHref } from "@/lib/contact";
import { hallFacts } from "@/lib/hotel-content";

// Built for the halls on the website at build time; a hall staff add later is rendered on its first visit.
export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getHalls()).filter(h => h.active).map(h => ({ slug: h.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hall = await getHallBySlug(slug);
  const facts = hall ? [hall.location, hall.capacity].map(f => f.trim()).filter(Boolean) : [];
  return {
    title: (hall?.name || "Banquet hall") + ", Sarnath | Hotel Ganga Imperial",
    description: hall
      ? `${hall.name} at Hotel Ganga Imperial, Sarnath${facts.length ? ": " + facts.join(", ") : ""}. Send your date and guest count for availability and a quote.`
      : undefined,
    ...canonical("/celebrations/halls/" + slug),
  };
}

// The same section headings and ruled bullet lists as the room pages (src/app/rooms/[slug]/page.tsx).
const sectionHeading = "mb-4 text-2xl";
/** An item of a ruled bullet list: a line under each, the text hanging beside a small diamond. */
const bulletItem =
  "grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 border-b py-2 break-inside-avoid before:size-1.25 before:-translate-y-[0.2em] before:rotate-45 before:bg-brand before:content-['']";

export default async function HallDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Only halls on the website have a page: one switched off (or never added) is not found.
  const halls = (await getHalls()).filter(h => h.active);
  const hall = halls.find(h => h.slug === slug);
  if (!hall) notFound();
  const facts = hallFacts(hall);
  const others = halls.filter(h => h.id !== hall.id);
  const reserve = {
    href: "/book?type=banquet&hall=" + encodeURIComponent(hall.slug),
    label: "Enquire about this hall",
  };
  const tel = telHref(SITE_CONFIG.contact.phone);
  const lists = (
    [
      ["Ideal for", hall.idealFor],
      ["Seating styles", hall.seating],
      ["Hall features", hall.features],
    ] as const
  ).filter(([, items]) => items.length);

  return (
    <InteriorShell reserve={reserve} whatsappText={`Hello, I'd like to ask about the ${hall.name}.`}>
      <BreadcrumbJsonLd
        items={[
          { name: "Weddings and events", path: "/celebrations" },
          { name: hall.name, path: "/celebrations/halls/" + hall.slug },
        ]}
      />
      <IntroFrame>
        <PageCrumbs title={hall.name} crumbs={[{ name: "Weddings and events", href: "/celebrations" }]} />

        <div className="grid items-start gap-8 sm:grid-cols-[minmax(0,1fr)_auto] md:gap-12">
          <div className="grid max-w-measure content-start gap-4">
            <h1 className={pageTitleClass}>{hall.name}</h1>
            {hall.description && <p className="m-0 text-base text-muted-foreground">{hall.description}</p>}
            {facts.length > 0 && (
              <dl className="flex flex-wrap gap-x-8 gap-y-3">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {/* Side by side; stacked at full width on phones. */}
            <div className="flex flex-wrap gap-x-6 gap-y-3 max-sm:flex-col">
              <Button asChild>
                <Link href={reserve.href} data-reserve-cta>
                  Enquire about this hall
                </Link>
              </Button>
              {tel && (
                <Button asChild variant="outline">
                  <a href={tel}>
                    <Icon name="phone" />
                    Call the hotel
                  </a>
                </Button>
              )}
            </div>
            <p className="m-0 text-sm text-muted-foreground">
              Capacity, layout and availability for your date are confirmed in the hotel&apos;s reply.
            </p>
          </div>
          {/* The photo's own size (380px) at most: beside the summary from 601px (240px on tablets), above it on phones. */}
          <figure className="relative m-0 w-full max-w-95 overflow-hidden rounded-sm bg-band sm:w-60 md:w-95">
            <Image
              src={hall.image}
              alt={hall.sample ? "Representative imagery for the " + hall.name : hall.name}
              width={380}
              height={285}
              sizes="(max-width: 600px) 100vw, (max-width: 900px) 240px, 380px"
              preload
              loading="eager"
              className="h-auto w-full"
            />
            {hall.sample && (
              <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                Representative photo
              </Badge>
            )}
          </figure>
        </div>
      </IntroFrame>

      <Container className="flex flex-col gap-16 pt-12 pb-section max-md:gap-12">
        {lists.length > 0 && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-8">
            {lists.map(([title, items], i) => (
              <section key={title} aria-labelledby={"hall-list-" + i}>
                <h2 id={"hall-list-" + i} className="mb-4 text-lg">
                  {title}
                </h2>
                <ul className="list-none">
                  {items.map((item, j) => (
                    <li key={j + "-" + item} className={bulletItem}>
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <section aria-labelledby="more-heading">
          <h2 id="more-heading" className={sectionHeading}>
            {others.length ? "Other halls" : "Banquet packages"}
          </h2>
          {others.length > 0 && (
            // The full page width, like the lists above it.
            <ul className="mb-6 list-none border-t">
              {others.map(h => (
                <li key={h.id}>
                  <Link
                    href={"/celebrations/halls/" + h.slug}
                    className="group flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b py-4 text-foreground no-underline"
                  >
                    <span className="font-heading text-xl leading-[1.2] decoration-1 underline-offset-[0.15em] group-hover:underline">
                      {h.name}
                    </span>
                    {h.capacity && <span className="text-sm text-muted-foreground">{h.capacity}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Button asChild variant="link">
            <Link href="/celebrations/packages">Compare banquet packages</Link>
          </Button>
        </section>
      </Container>
    </InteriorShell>
  );
}
