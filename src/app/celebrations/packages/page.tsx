import { canonical } from "@/lib/seo";
import Link from "next/link";
import InteriorShell from "@/components/InteriorShell";
import { CELEBRATION_REQUEST } from "@/components/BookingWays";
import Icon from "@/components/Icon";
import { getBanquetPackages } from "@/lib/db";

// Packages (Admin → Banquet Packages): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/celebrations/packages"),
  title: "Banquet packages | Hotel Ganga Imperial",
  description:
    "Compare banquet packages at Hotel Ganga Imperial: indicative prices, guest counts and what each includes. Send a request and the hotel replies with availability and a quote.",
};

/** "Gold" for "Gold Package", so the button reads "Enquire about the Gold package" whichever way it was named. */
const shortName = (name: string) => name.replace(/\s+package$/i, "").trim() || name;

export default async function PackagesPage() {
  const packages = (await getBanquetPackages()).filter(p => p.active);
  return (
    <InteriorShell reserve={CELEBRATION_REQUEST}>
      <div className="wrap page-intro">
        <Link className="back-inline" href="/celebrations">
          <Icon name="arrow-left" position="start" />
          Celebrations
        </Link>
        <h1>Banquet packages</h1>
        <p>
          Compare what each package includes and the guest count it suits. Choose one in your request, or send your date
          and talk the options through with the hotel.
        </p>
      </div>

      <section className="wrap venue-packages" aria-label="Packages">
        {packages.length > 0 ? (
          <div className="package-sheets">
            {packages.map(p => (
              <article key={p.id} className="package-sheet" aria-labelledby={"package-" + p.id}>
                <h2 id={"package-" + p.id}>{p.name}</h2>
                {p.capacity && <p className="package-sheet-cap">{p.capacity}</p>}
                <p className="package-sheet-price">
                  <strong>{p.price || "Price on request"}</strong>
                  {p.price && <small>Indicative, before taxes</small>}
                </p>
                {p.description && <p>{p.description}</p>}
                {p.includes.length > 0 && (
                  <>
                    <h3 id={"package-includes-" + p.id}>Included</h3>
                    <ul className="venue-list" aria-labelledby={"package-includes-" + p.id}>
                      {p.includes.map((item, i) => (
                        <li key={i + "-" + item}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
                <Link
                  className="btn btn-solid"
                  href={"/book?type=banquet&package=" + encodeURIComponent("Banquet - " + p.name)}
                  data-reserve-cta
                >
                  Enquire about the {shortName(p.name)} package
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="page-lead">
            No packages are listed right now. Send your date and guest count and the hotel will reply with options.
          </p>
        )}
        <p className="small-note">
          Prices and inclusions are indicative and subject to hotel confirmation. Taxes are extra.
        </p>
      </section>

      <div className="wrap venue-closing">
        <section className="room-cta" aria-labelledby="unsure-heading">
          <h2 id="unsure-heading">Not sure which package?</h2>
          <p>Send your date and guest count without choosing one, and talk the options through with the hotel.</p>
          <Link className="btn btn-solid" href="/book?type=banquet" data-reserve-cta>
            Plan your celebration <Icon name="arrow-right" position="end" />
          </Link>
        </section>
      </div>
    </InteriorShell>
  );
}
