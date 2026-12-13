import Image from "next/image";
import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import BookingWays, { DINING_REQUEST } from "@/components/BookingWays";
import { openingHours } from "@/components/Dining";
import { getDiningOptions, getSettings } from "@/lib/db";
import { PHOTOS, RESTAURANT_NAME } from "@/lib/config";
import type { DiningOption } from "@/lib/types";

// Menu options (Admin → Dining) and opening hours (Admin → Settings): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/dining"),
  title: `${RESTAURANT_NAME} restaurant and bar in Sarnath, Varanasi | Hotel Ganga Imperial`,
  description: `${RESTAURANT_NAME}, Hotel Ganga Imperial's multi-cuisine restaurant in Sarnath: breakfast to dinner prepared by in-house chefs, a bar, and catering for events. See the menu and book a table.`,
};

const CATEGORY_NAMES: Record<DiningOption["category"], string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  "room-service": "Room service",
  "event-catering": "Event catering",
};

const photo = PHOTOS.lounge;

export default async function Page() {
  const [options, settings] = await Promise.all([getDiningOptions(), getSettings()]);
  const menu = options.filter(o => o.active);
  const hours = openingHours({ restaurant: settings.restaurantHours, bar: settings.barHours });
  return (
    <InteriorShell reserve={DINING_REQUEST} whatsappText={`Hello, I'd like to book a table at ${RESTAURANT_NAME}.`}>
      <PageIntro
        title={`${RESTAURANT_NAME} restaurant and bar`}
        aside={
          <figure className="intro-photo photo">
            <Image src={photo.src} alt={photo.caption} width={380} height={290} sizes="380px" preload />
            {photo.sample && <span className="chip">Representative photo</span>}
          </figure>
        }
      >
        <p>
          Our multi-cuisine restaurant serves everything from breakfast to dinner, prepared by the hotel&apos;s own
          chefs, with a bar for the evening.
        </p>
        {hours.length > 0 && (
          <dl className="hours-list">
            {hours.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="num">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="actions">
          <Link className="btn btn-solid" href={DINING_REQUEST.href} data-reserve-cta>
            {DINING_REQUEST.label}
          </Link>
          <a className="text-link" href="#book">
            Prefer to call or WhatsApp?
          </a>
        </div>
      </PageIntro>

      {menu.length > 0 && (
        <section className="section" aria-labelledby="menu-heading">
          <div className="wrap">
            <div className="section-head">
              <h2 id="menu-heading">Menu and prices</h2>
              <p>Indicative prices, before GST. The hotel confirms them when it replies.</p>
            </div>
            <ul className="menu-list">
              {menu.map(o => (
                <li key={o.id} className="menu-item">
                  <p className="menu-category">{CATEGORY_NAMES[o.category] ?? o.category}</p>
                  <h3>{o.name}</h3>
                  {o.description && <p className="menu-text">{o.description}</p>}
                  <p className="menu-price">
                    <span className="num">{o.price}</span>
                    {o.sample && <span className="sample-label">Sample price</span>}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <BookingWays
        heading="Book a table"
        lead="Choose whichever way suits you. The hotel checks the date and replies. Nothing is reserved until the hotel confirms, and nothing is paid online."
        ready={[
          "The date, and the time you'd like",
          "How many guests are coming (up to 20)",
          "Any occasion or dietary needs",
        ]}
        request={{
          ...DINING_REQUEST,
          text: "Share your date, how many are coming and the time you'd like. The hotel replies by phone or email.",
        }}
        whatsappText={`Hello, I'd like to book a table at ${RESTAURANT_NAME}, Hotel Ganga Imperial.`}
      />
    </InteriorShell>
  );
}
