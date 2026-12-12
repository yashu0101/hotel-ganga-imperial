import { canonical } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import InteriorShell from "@/components/InteriorShell";
import BookingWays, { CELEBRATION_REQUEST } from "@/components/BookingWays";
import Icon from "@/components/Icon";
import { getBanquetPackages, getHalls } from "@/lib/db";
import { hallFacts } from "@/lib/hotel-content";

// Halls (Admin → Halls) and packages (Admin → Banquet Packages): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;

export async function generateMetadata() {
  const halls = (await getHalls()).filter(h => h.active);
  const named = halls.map(h => (h.capacity ? `${h.name}: ${h.capacity}.` : h.name + ".")).join(" ");
  return {
    ...canonical("/celebrations"),
    title: "Celebrations & banquet halls | Hotel Ganga Imperial",
    description:
      `Banquet halls for weddings, receptions, corporate events and family functions. ${named} Compare banquet packages and send a request.`
        .replace(/\s+/g, " ")
        .trim(),
  };
}

// Reservations are requests: nothing is held until the guest and the hotel agree the details.
const STEPS = [
  {
    title: "Send your date and guest count",
    text: "Choose a hall or a package, or tell us you’re not sure yet. Add the occasion and anything the hotel should know.",
  },
  {
    title: "The hotel replies with availability and a quote",
    text: "Staff check the halls for your date and reply with what’s possible, the price and what’s included.",
  },
  {
    title: "You confirm directly with the hotel",
    text: "Nothing is reserved until you and the hotel agree the details. No payment is taken on this website.",
  },
];

export default async function CelebrationsPage() {
  const [allHalls, allPackages] = await Promise.all([getHalls(), getBanquetPackages()]);
  const halls = allHalls.filter(h => h.active),
    packages = allPackages.filter(p => p.active);
  return (
    <InteriorShell reserve={CELEBRATION_REQUEST}>
      <div className="wrap page-intro">
        <span className="eyebrow">HOTEL GANGA IMPERIAL</span>
        <h1>Celebrations & banquet halls</h1>
        <p>
          Weddings, receptions, corporate events and family functions. Choose a hall or a package, or send your date and
          guest count and the hotel will reply with availability and a quote.
        </p>
        <div className="booking-start">
          <Link className="btn btn-solid" href={CELEBRATION_REQUEST.href} data-reserve-cta>
            {CELEBRATION_REQUEST.label}
          </Link>
          <a className="text-action" href="#book">
            Prefer to call or WhatsApp?
          </a>
        </div>
      </div>

      {halls.length > 0 && (
        <section className="wrap" aria-labelledby="halls-heading">
          <h2 id="halls-heading" className="venue-heading">
            Our banquet halls
          </h2>
          <div className="venue-grid">
            {halls.map((hall, i) => {
              const facts = hallFacts({ ...hall, area: "" });
              return (
                <article key={hall.id} className="venue-card" aria-labelledby={"hall-" + hall.slug}>
                  <figure className="venue-photo">
                    <Image
                      src={hall.image}
                      alt={hall.sample ? "Representative imagery for the " + hall.name : hall.name}
                      width={720}
                      height={450}
                      sizes="(max-width:900px) 100vw, 50vw"
                      loading={i < 2 ? "eager" : "lazy"}
                    />
                    {hall.sample && <span className="chip">Representative photo</span>}
                  </figure>
                  <div className="venue-body">
                    <h3 id={"hall-" + hall.slug}>{hall.name}</h3>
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
                    {hall.description && <p className="venue-line">{hall.description}</p>}
                    <div className="venue-actions">
                      <Link
                        className="btn btn-solid"
                        href={"/book?type=banquet&hall=" + encodeURIComponent(hall.slug)}
                        data-reserve-cta
                      >
                        Enquire about this hall<span className="sr-only">: {hall.name}</span>
                      </Link>
                      <Link className="text-action" href={"/celebrations/halls/" + hall.slug}>
                        Hall details<span className="sr-only"> for {hall.name}</span>
                        <Icon name="arrow-right" position="end" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {packages.length > 0 && (
        <section className="wrap" aria-labelledby="packages-heading">
          <h2 id="packages-heading" className="venue-heading">
            Banquet packages
          </h2>
          <p className="page-lead">Start from a package that suits your guest count, then talk the details through.</p>
          <ul className="tariff">
            {packages.map(p => (
              <li key={p.id}>
                <span className="tariff-name">
                  <strong>{p.name}</strong>
                  {p.capacity && <small>{p.capacity}</small>}
                </span>
                <span className="tariff-leader" aria-hidden="true" />
                <span className="tariff-price">{p.price || "On request"}</span>
              </li>
            ))}
          </ul>
          <p className="small-note">Prices are indicative and subject to hotel confirmation. Taxes are extra.</p>
          <Link className="text-action" href="/celebrations/packages">
            Compare all packages <Icon name="arrow-right" position="end" />
          </Link>
        </section>
      )}

      <section className="wrap" aria-labelledby="steps-heading">
        <h2 id="steps-heading" className="venue-heading">
          How a celebration request works
        </h2>
        <ol className="allocation-steps venue-steps">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <span aria-hidden="true">0{i + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="wrap booking-ways-wrap">
        <BookingWays
          heading="Book your celebration"
          lead="Choose whichever way suits you. The hotel checks your date and replies with availability and a quote. Nothing is reserved until you agree the details, and nothing is paid online."
          ready={[
            "The date of your event",
            "Roughly how many guests",
            "The occasion",
            "A hall or package, if you have one in mind",
          ]}
          request={{
            ...CELEBRATION_REQUEST,
            text: "Choose a hall or package and share your date. The hotel replies by phone or email.",
          }}
          whatsappText="Hello, I’d like to ask about a celebration at Hotel Ganga Imperial."
        />
      </div>
    </InteriorShell>
  );
}
