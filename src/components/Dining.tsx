import Image from "next/image";
import Link from "next/link";
import { PHOTOS, RESTAURANT_NAME } from "@/lib/config";
import { DINING_REQUEST } from "@/components/BookingWays";

const photo = PHOTOS.lounge;

/** Opening hours from Admin → Settings as [label, value]; empty ones are left out. */
export function openingHours(hours: { restaurant: string; bar: string }) {
  return (
    [
      [RESTAURANT_NAME + " restaurant", hours.restaurant],
      ["Bar", hours.bar],
    ] as const
  ).filter(([, value]) => value.trim());
}

/** Home page: the restaurant and bar, with their hours. The menu lives on /dining. */
export default function Dining({ hours }: { hours: { restaurant: string; bar: string } }) {
  const opening = openingHours(hours);
  return (
    <section className="section dining" id="dining" aria-labelledby="dining-heading">
      <div className="wrap dining-grid">
        <div>
          <div className="section-head">
            <h2 id="dining-heading">{RESTAURANT_NAME} restaurant and bar</h2>
            <p>
              Our multi-cuisine restaurant serves everything from breakfast to dinner, prepared by the hotel&apos;s own
              chefs. Book a table, or ask about a group meal.
            </p>
          </div>
          {opening.length > 0 && (
            <dl className="hours-list">
              {opening.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className="num">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="actions">
            <Link className="btn btn-line" href={DINING_REQUEST.href}>
              {DINING_REQUEST.label}
            </Link>
            <Link className="text-link" href="/dining">
              See the menu
            </Link>
          </div>
        </div>
        <figure className="dining-photo photo">
          <Image src={photo.src} alt={photo.caption} width={380} height={290} sizes="(max-width:900px) 100vw, 380px" />
          {photo.sample && <span className="chip">Representative photo</span>}
        </figure>
      </div>
    </section>
  );
}
