import Image from "next/image";
import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import BookingWays, { CELEBRATION_REQUEST } from "@/components/BookingWays";
import { getBanquetPackages, getHalls } from "@/lib/db";
import { PHOTOS } from "@/lib/config";
import { hallFacts } from "@/lib/hotel-content";

// Halls (Admin → Halls) and packages (Admin → Banquet Packages): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;

export async function generateMetadata() {
  const halls = (await getHalls()).filter(h => h.active);
  const named = halls.map(h => (h.capacity ? `${h.name}: ${h.capacity}.` : h.name + ".")).join(" ");
  return {
    ...canonical("/celebrations"),
    title: "Weddings and banquet halls in Sarnath, Varanasi | Hotel Ganga Imperial",
    description:
      `Banquet and marriage halls in Sarnath, Varanasi for weddings, receptions, corporate events and family functions. ${named} Compare packages and send a request.`
        .replace(/\s+/g, " ")
        .trim(),
  };
}

// Reservations are requests: nothing is held until the guest and the hotel agree the details.
const STEPS = [
  {
    title: "Send your date and guest count",
    text: "Choose a hall or a package, or say you're not sure yet. Add the occasion and anything the hotel should know.",
  },
  {
    title: "The hotel replies with availability and a quote",
    text: "Staff check the halls for your date and reply with what's possible, the price and what's included.",
  },
  {
    title: "You confirm directly with the hotel",
    text: "Nothing is reserved until you and the hotel agree the details. No payment is taken on this website.",
  },
];

const photo = PHOTOS.banquet;

export default async function CelebrationsPage() {
  const [allHalls, allPackages] = await Promise.all([getHalls(), getBanquetPackages()]);
  const halls = allHalls.filter(h => h.active),
    packages = allPackages.filter(p => p.active);
  return (
    <InteriorShell
      reserve={CELEBRATION_REQUEST}
      whatsappText="Hello, I'd like to ask about a celebration at Hotel Ganga Imperial."
    >
      <PageIntro
        title="Weddings and banquets in Sarnath, Varanasi"
        aside={
          <figure className="intro-photo photo">
            <Image src={photo.src} alt={photo.caption} width={380} height={285} sizes="380px" preload />
            {photo.sample && <span className="chip">Representative photo</span>}
          </figure>
        }
      >
        <p>
          Weddings, receptions, corporate events and family functions, with{" "}
          {halls.length > 1 ? "banquet and marriage halls" : "a banquet and marriage hall"}, in-house catering and rooms
          for your guests in the same building. Send your date and guest count and the hotel replies with availability
          and a quote.
        </p>
        <div className="actions">
          <Link className="btn btn-solid" href={CELEBRATION_REQUEST.href} data-reserve-cta>
            {CELEBRATION_REQUEST.label}
          </Link>
          <a className="text-link" href="#book">
            Prefer to call or WhatsApp?
          </a>
        </div>
      </PageIntro>

      {halls.length > 0 && (
        <section className="section" aria-labelledby="halls-heading">
          <div className="wrap">
            <div className="section-head">
              <h2 id="halls-heading">Our banquet halls</h2>
            </div>
            <div className="hall-grid">
              {halls.map(hall => {
                const facts = hallFacts({ ...hall, area: "" });
                return (
                  <article key={hall.id} className="hall-card" aria-labelledby={"hall-" + hall.slug}>
                    <h3 id={"hall-" + hall.slug}>{hall.name}</h3>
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
                    {hall.description && <p className="hall-card-text">{hall.description}</p>}
                    <div className="card-actions">
                      <Link className="btn btn-line" href={"/book?type=banquet&hall=" + encodeURIComponent(hall.slug)}>
                        Enquire about this hall<span className="sr-only">: {hall.name}</span>
                      </Link>
                      <Link className="text-link" href={"/celebrations/halls/" + hall.slug}>
                        Hall details<span className="sr-only"> for {hall.name}</span>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {packages.length > 0 && (
        <section className="section section-band" aria-labelledby="packages-heading">
          <div className="wrap">
            <div className="section-head">
              <h2 id="packages-heading">Banquet packages</h2>
              <p>Start from a package that suits your guest count, then talk the details through.</p>
            </div>
            <ul className="tariff">
              {packages.map(p => (
                <li key={p.id}>
                  <span className="tariff-name">
                    <strong>{p.name}</strong>
                    {p.capacity && <small>{p.capacity}</small>}
                  </span>
                  <span className="tariff-price">
                    <span className="num">{p.price || "On request"}</span>
                    {p.sample && p.price && <span className="sample-label">Sample price</span>}
                  </span>
                </li>
              ))}
            </ul>
            <p className="note">Indicative prices, before GST. The hotel confirms them when it replies.</p>
            <Link className="text-link" href="/celebrations/packages">
              Compare all packages
            </Link>
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="steps-heading">
        <div className="wrap">
          <div className="section-head">
            <h2 id="steps-heading">How a celebration request works</h2>
          </div>
          <ol className="step-list">
            {STEPS.map(step => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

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
        whatsappText="Hello, I'd like to ask about a celebration at Hotel Ganga Imperial."
      />
    </InteriorShell>
  );
}
