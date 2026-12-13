import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import { CELEBRATION_REQUEST } from "@/components/BookingWays";
import { getBanquetPackages } from "@/lib/db";

// Packages (Admin → Banquet Packages): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/celebrations/packages"),
  title: "Banquet packages in Sarnath, Varanasi | Hotel Ganga Imperial",
  description:
    "Compare banquet packages at Hotel Ganga Imperial, Sarnath: indicative prices, guest counts and what each includes. Send a request and the hotel replies with availability and a quote.",
};

/** "Gold" for "Gold Package", so the button reads "Enquire about the Gold package" whichever way it was named. */
const shortName = (name: string) => name.replace(/\s+package$/i, "").trim() || name;

export default async function PackagesPage() {
  const packages = (await getBanquetPackages()).filter(p => p.active);
  return (
    <InteriorShell reserve={CELEBRATION_REQUEST}>
      <BreadcrumbJsonLd
        items={[
          { name: "Weddings and events", path: "/celebrations" },
          { name: "Banquet packages", path: "/celebrations/packages" },
        ]}
      />
      <PageIntro title="Banquet packages" crumbs={[{ name: "Weddings and events", href: "/celebrations" }]}>
        <p>
          Compare what each package includes and the guest count it suits. Choose one in your request, or send your date
          and talk the options through with the hotel.
        </p>
      </PageIntro>

      <section className="section" aria-label="Packages">
        <div className="wrap">
          {packages.length > 0 ? (
            <div className="package-grid">
              {packages.map(p => (
                <article key={p.id} className="package-card" aria-labelledby={"package-" + p.id}>
                  <h2 id={"package-" + p.id}>{p.name}</h2>
                  {p.capacity && <p className="package-capacity">{p.capacity}</p>}
                  <p className="package-price">
                    <strong className="num">{p.price || "Price on request"}</strong>
                    {p.price && (
                      <small>
                        Indicative, before GST
                        {p.sample && <span className="sample-label">Sample price</span>}
                      </small>
                    )}
                  </p>
                  {p.description && <p>{p.description}</p>}
                  {p.includes.length > 0 && (
                    <>
                      <h3 id={"package-includes-" + p.id}>Included</h3>
                      <ul className="included-list" aria-labelledby={"package-includes-" + p.id}>
                        {p.includes.map((item, i) => (
                          <li key={i + "-" + item}>{item}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  <div className="card-actions">
                    <Link
                      className="btn btn-line"
                      href={"/book?type=banquet&package=" + encodeURIComponent("Banquet - " + p.name)}
                    >
                      Enquire about the {shortName(p.name)} package
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="lede">
              No packages are listed right now. Send your date and guest count and the hotel will reply with options.
            </p>
          )}
          <p className="note">Prices and inclusions are confirmed by the hotel when it replies.</p>
        </div>
      </section>

      <section className="section cta-band night" aria-labelledby="unsure-heading">
        <div className="wrap cta-band-inner">
          <div>
            <h2 id="unsure-heading">Not sure which package?</h2>
            <p>Send your date and guest count without choosing one, and talk the options through with the hotel.</p>
          </div>
          <Link className="btn btn-solid" href="/book?type=banquet" data-reserve-cta>
            Plan your celebration
          </Link>
        </div>
      </section>
    </InteriorShell>
  );
}
