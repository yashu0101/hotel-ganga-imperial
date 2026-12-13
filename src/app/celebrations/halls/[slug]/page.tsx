import { canonical } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import InteriorShell from "@/components/InteriorShell";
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
    title: (hall?.name || "Banquet hall") + " | Hotel Ganga Imperial",
    description: hall
      ? `${hall.name} at Hotel Ganga Imperial${facts.length ? ": " + facts.join(", ") : ""}. Send your date and guest count for availability and a quote.`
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
  const bookHref = "/book?type=banquet&hall=" + encodeURIComponent(hall.slug);
  const tel = telHref(SITE_CONFIG.contact.phone);
  const lists = (
    [
      ["Ideal for", hall.idealFor],
      ["Seating styles", hall.seating],
      ["Hall features", hall.features],
    ] as const
  ).filter(([, items]) => items.length);

  return (
    <InteriorShell reserve={{ href: bookHref, label: "Enquire about this hall" }}>
      <div className="wrap room-detail">
        <nav className="crumbs" aria-label="Breadcrumb">
          <ol>
            <li>
              <Link href="/">Home</Link>
            </li>
            <li>
              <Link href="/celebrations">Celebrations</Link>
            </li>
            <li aria-current="page">{hall.name}</li>
          </ol>
        </nav>

        <div className="room-detail-grid">
          <figure className="detail-photograph">
            <Image
              src={hall.image}
              alt={hall.sample ? "Representative imagery for the " + hall.name : hall.name}
              width={1000}
              height={750}
              sizes="(max-width:900px) 100vw, 55vw"
              preload
              loading="eager"
            />
            {hall.sample && <span className="chip">Representative photo</span>}
            {hall.sample && <figcaption>The hall’s layout and décor for your event may differ.</figcaption>}
          </figure>

          <aside className="room-summary venue-summary" aria-label={hall.name + " summary"}>
            <h1>{hall.name}</h1>
            {hall.description && <p>{hall.description}</p>}
            {facts.length > 0 && (
              <dl className="venue-facts">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <Link className="btn btn-solid" href={bookHref} data-reserve-cta>
              Enquire about this hall <Icon name="arrow-right" position="end" />
            </Link>
            {tel && (
              <a className="btn venue-call" href={tel}>
                <Icon name="phone" position="start" />
                Call the hotel
              </a>
            )}
            <p className="small-note">
              Capacity, layout and availability for your date are confirmed in the hotel&apos;s reply.
            </p>
          </aside>
        </div>

        {lists.length > 0 && (
          <div className="room-section venue-lists">
            {lists.map(([title, items], i) => (
              <section key={title} aria-labelledby={"hall-list-" + i}>
                <h2 id={"hall-list-" + i}>{title}</h2>
                <ul className="venue-list">
                  {items.map((item, i) => (
                    <li key={i + "-" + item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <section className="room-section" aria-labelledby="more-heading">
          <h2 id="more-heading">{others.length ? "Other halls" : "Banquet packages"}</h2>
          {others.length > 0 && (
            <ul className="other-rooms">
              {others.map(h => (
                <li key={h.id}>
                  <Link href={"/celebrations/halls/" + h.slug}>
                    <Image
                      src={h.image}
                      alt={h.sample ? "Representative imagery for " + h.name : h.name}
                      width={480}
                      height={340}
                      sizes="(max-width:600px) 100vw, 33vw"
                    />
                    <strong>{h.name}</strong>
                    {h.capacity && <small>{h.capacity}</small>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="text-action" href="/celebrations/packages">
            Compare banquet packages <Icon name="arrow-right" position="end" />
          </Link>
        </section>
      </div>
    </InteriorShell>
  );
}
