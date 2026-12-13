import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import Icon from "@/components/Icon";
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
    title: (hall?.name || "Banquet hall") + " in Sarnath, Varanasi | Hotel Ganga Imperial",
    description: hall
      ? `${hall.name} at Hotel Ganga Imperial, Sarnath${facts.length ? ": " + facts.join(", ") : ""}. Send your date and guest count for availability and a quote.`
      : undefined,
    ...canonical("/celebrations/halls/" + slug),
  };
}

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
      <div className="wrap room-detail">
        <nav className="crumbs" aria-label="Breadcrumb">
          <ol>
            <li>
              <Link href="/">Home</Link>
            </li>
            <li>
              <Link href="/celebrations">Weddings and events</Link>
            </li>
            <li aria-current="page">{hall.name}</li>
          </ol>
        </nav>

        <div className="hall-detail-grid">
          <div className="room-summary">
            <h1>{hall.name}</h1>
            {hall.description && <p className="room-summary-text">{hall.description}</p>}
            {facts.length > 0 && (
              <dl className="hall-facts">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="actions">
              <Link className="btn btn-solid" href={reserve.href} data-reserve-cta>
                Enquire about this hall
              </Link>
              {tel && (
                <a className="btn btn-line" href={tel}>
                  <Icon name="phone" position="start" />
                  Call the hotel
                </a>
              )}
            </div>
            <p className="note">
              Capacity, layout and availability for your date are confirmed in the hotel&apos;s reply.
            </p>
          </div>
          <figure className="intro-photo photo">
            <Image
              src={hall.image}
              alt={hall.sample ? "Representative imagery for the " + hall.name : hall.name}
              width={380}
              height={285}
              sizes="380px"
              preload
              loading="eager"
            />
            {hall.sample && <span className="chip">Representative photo</span>}
          </figure>
        </div>

        {lists.length > 0 && (
          <div className="room-section hall-lists">
            {lists.map(([title, items], i) => (
              <section key={title} aria-labelledby={"hall-list-" + i}>
                <h2 id={"hall-list-" + i}>{title}</h2>
                <ul className="included-list">
                  {items.map((item, j) => (
                    <li key={j + "-" + item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <section className="room-section" aria-labelledby="more-heading">
          <h2 id="more-heading">{others.length ? "Other halls" : "Banquet packages"}</h2>
          {others.length > 0 && (
            <ul className="hall-list">
              {others.map(h => (
                <li key={h.id}>
                  <Link href={"/celebrations/halls/" + h.slug}>
                    <span className="hall-list-name">{h.name}</span>
                    {h.capacity && <span className="hall-list-facts">{h.capacity}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="text-link" href="/celebrations/packages">
            Compare banquet packages
          </Link>
        </section>
      </div>
    </InteriorShell>
  );
}
