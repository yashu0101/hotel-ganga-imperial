import Image from "next/image";
import Link from "next/link";
import { PHOTOS, RESTAURANT_NAME } from "@/lib/config";
import type { DiningOption } from "@/lib/types";
import Icon from "@/components/Icon";
import { DINING_REQUEST } from "@/components/BookingWays";

const photo = PHOTOS.lounge;

// In preview mode (homepage) only the introduction is shown; /dining passes the menu options.
// Opening hours come from Admin → Settings; an empty one is left out.
export default function Dining({
  options = [],
  preview = false,
  hours,
}: {
  options?: DiningOption[];
  preview?: boolean;
  hours: { restaurant: string; bar: string };
}) {
  const active = options.filter(d => d.active);
  const opening = (
    [
      [RESTAURANT_NAME + " restaurant", hours.restaurant],
      ["Bar", hours.bar],
    ] as const
  ).filter(([, value]) => value.trim());
  return (
    <section className={preview ? "dining" : "dining dining-full"} id="dining">
      <div className="wrap fan-wrap">
        <div>
          {/* On /dining the page h1 already names the section. */}
          {preview && <h2>Dining</h2>}
          <p style={preview ? { marginTop: 24 } : undefined}>
            At {RESTAURANT_NAME}, our multi-cuisine restaurant, every meal from a hearty breakfast to a candlelit dinner
            is prepared fresh by our in-house chefs.
          </p>
          {opening.length > 0 && (
            <dl className="dining-hours" aria-label="Opening hours">
              {opening.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="booking-start">
            <Link className="btn btn-solid" href={DINING_REQUEST.href} data-reserve-cta>
              {DINING_REQUEST.label}
            </Link>
            {!preview && (
              <a className="text-action" href="#book">
                Prefer to call or WhatsApp?
              </a>
            )}
          </div>
        </div>
        <div className="fan">
          <figure>
            <Image src={photo.src} alt={photo.caption} width={380} height={475} loading={preview ? "lazy" : "eager"} />
            {photo.sample && <span className="chip">Representative photo</span>}
            <figcaption>{photo.caption}</figcaption>
          </figure>
        </div>
      </div>

      {preview && (
        <div className="wrap section-action">
          <a className="text-action" href="/dining">
            Explore dining & menu <Icon name="arrow-right" position="end" />
          </a>
        </div>
      )}
      {!preview && active.length > 0 && (
        <div className="wrap">
          <div className="head" style={{ marginTop: 48 }}>
            <h2>Menu & Pricing</h2>
            <p>Fresh, seasonal meals prepared by our in-house chefs.</p>
          </div>
          <div className="dining-grid">
            {active.map(opt => (
              <div key={opt.id} className="dining-card card-lift">
                <div className="dining-cat">{opt.category.replace("-", " ")}</div>
                <h3>{opt.name}</h3>
                <p>{opt.description}</p>
                <div className="dining-price">{opt.price}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
