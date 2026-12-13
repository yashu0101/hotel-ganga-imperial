import type { Offer } from "@/lib/types";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** The offer's conditions in words, e.g. ["Arrive at least 30 days after booking", "Stay at least 2 nights"]. */
export function offerConditions(o: Pick<Offer, "minAdvanceDays" | "minNights">) {
  return [
    o.minAdvanceDays ? `Arrive at least ${o.minAdvanceDays} days after booking` : "",
    o.minNights ? `Stay at least ${o.minNights} nights` : "",
  ].filter(Boolean);
}

/** Offers that are switched on and valid today in hotel time. */
export function currentOffers(offers: Offer[]) {
  const now = today();
  return offers.filter(o => o.active && (!o.validFrom || o.validFrom <= now) && (!o.validTo || o.validTo >= now));
}

function validity(o: Offer) {
  if (o.validFrom && o.validTo) return `Valid ${formatDate(o.validFrom)} to ${formatDate(o.validTo)}`;
  if (o.validFrom) return `From ${formatDate(o.validFrom)}`;
  if (o.validTo) return `Until ${formatDate(o.validTo)}`;
  return "";
}

/**
 * Home page, second section, only while an offer is current. Each card states its validity and conditions; the
 * hotel checks them and applies the offer when it confirms the rate, so nothing here promises the discount.
 */
export default function Offers({ offers }: { offers: Offer[] }) {
  const visible = currentOffers(offers);
  if (visible.length === 0) return null;
  return (
    <section className="section offers" id="offers" aria-labelledby="offers-heading">
      <div className="wrap">
        <div className="section-head">
          <h2 id="offers-heading">Current offers</h2>
          <p>The hotel checks each offer&apos;s dates and conditions and applies it when it confirms your rate.</p>
        </div>
        <ul className="offer-list">
          {visible.map(o => {
            const conditions = [validity(o), ...offerConditions(o)].filter(Boolean);
            return (
              <li key={o.id} className="offer-card">
                <p className="offer-discount">{o.discount}</p>
                <h3>{o.title}</h3>
                <p>{o.description}</p>
                {conditions.length > 0 && (
                  <ul className="offer-conditions">
                    {conditions.map(c => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                )}
                {o.code && (
                  <p className="offer-code">
                    Code <strong className="num">{o.code}</strong>
                  </p>
                )}
                <a
                  className="btn btn-line"
                  href={
                    "/book?offer=" + encodeURIComponent(o.title) + (o.code ? "&code=" + encodeURIComponent(o.code) : "")
                  }
                >
                  Request this offer<span className="sr-only">: {o.title}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
