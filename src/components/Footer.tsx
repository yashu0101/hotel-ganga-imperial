import Link from "next/link";
import type { CSSProperties } from "react";
import { SITE_CONFIG, RESTAURANT_NAME } from "@/lib/config";
import { sameNumber, telHref, whatsappHref } from "@/lib/contact";
import { getSettings } from "@/lib/db";
import { REQUEST_COPY } from "@/lib/request-copy";
import Icon, { NewTabNote } from "@/components/Icon";

const NAME = "Ganga Imperial";

const STAY = [
  { href: "/rooms", label: "Rooms and suites" },
  { href: "/dining", label: "Re-Treat restaurant and bar" },
  { href: "/celebrations", label: "Weddings and events" },
  { href: "/celebrations/packages", label: "Banquet packages" },
];
const HELP = [
  { href: "/guest-information", label: "Policies and FAQs" },
  { href: "/track", label: "Track a request" },
  { href: "/contact", label: "Contact and directions" },
  { href: "/privacy", label: "Privacy notice" },
];

// The hotel's name rendered letter by letter so it can ripple like the river on hover.
function Letters() {
  return NAME.split("").map((ch, i) => (
    <span key={i} style={{ "--i": i } as CSSProperties}>
      {/* A plain space collapses inside an inline-block, so the gap between the words is a no-break space. */}
      {ch === " " ? "\u00a0" : ch}
    </span>
  ));
}

/**
 * Shared by every guest page but /book. Only configured contact details and approved times are shown; missing
 * ones are listed in the admin launch checklist instead.
 */
export default async function Footer() {
  const settings = await getSettings();
  const c = SITE_CONFIG.contact;
  const whatsapp = whatsappHref(c.whatsapp);
  // The main number first (calls and WhatsApp), then the other reservations numbers, each once.
  const phones = [...new Set([c.phone, c.phone2, c.phone3])].filter(phone => telHref(phone));
  const hours = (
    [
      ["Check-in", settings.checkIn],
      ["Check-out", settings.checkOut],
      [RESTAURANT_NAME + " restaurant", settings.restaurantHours],
      ["Bar", settings.barHours],
    ] as const
  ).filter(([, value]) => value.trim());
  return (
    <footer className="site-footer night">
      <div className="wrap footer-invite">
        <h2>A stay to look forward to.</h2>
        <p>
          Share your dates or celebration plans and the hotel replies with availability and a price.{" "}
          {REQUEST_COPY.noPayment}
        </p>
        <Link className="btn btn-solid" href="/book" data-reserve-cta>
          Request a stay
        </Link>
      </div>

      <div className="wrap footer-columns">
        <nav aria-label="Stay with us">
          <h3>Stay</h3>
          <ul>
            {STAY.map(link => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Help">
          <h3>Help</h3>
          <ul>
            {HELP.map(link => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h3>Reach us</h3>
          {c.address && <address>{c.address}</address>}
          <ul>
            {phones.map(phone => (
              <li key={phone}>
                <a href={telHref(phone)}>
                  <Icon name="phone" position="start" />
                  <span className="num">{phone}</span>
                  {whatsapp && sameNumber(phone, c.whatsapp) && (
                    <span className="footer-aside"> calls and WhatsApp</span>
                  )}
                </a>
              </li>
            ))}
            {whatsapp && (
              <li>
                <a href={whatsapp} target="_blank" rel="noreferrer">
                  <Icon name="chat" position="start" />
                  Chat on WhatsApp
                  <NewTabNote />
                </a>
              </li>
            )}
            {c.email && (
              <li>
                <a href={"mailto:" + c.email}>
                  <Icon name="mail" position="start" />
                  {c.email}
                </a>
              </li>
            )}
            {c.mapEmbedUrl && (
              <li>
                <a href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                  <Icon name="pin" position="start" />
                  Get directions
                  <NewTabNote />
                </a>
              </li>
            )}
          </ul>
        </div>
        {hours.length > 0 && (
          <div>
            <h3>Hours</h3>
            <dl className="footer-hours">
              {hours.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className="num">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>

      {/* The name and its reflection on the river: the site's one decorative flourish. */}
      <div className="footer-river" aria-hidden="true">
        <div className="wrap">
          <p className="footer-mark">
            <Letters />
          </p>
          <p className="footer-mark footer-reflection">
            <Letters />
          </p>
        </div>
      </div>

      <div className="wrap footer-base">
        <p>
          © {new Date().getFullYear()} {settings.legalEntity || SITE_CONFIG.hotelName}
        </p>
        <p>
          Rates are indicative and before GST. Cancellation and payment terms come with the hotel&apos;s reply to your
          request.
        </p>
      </div>
    </footer>
  );
}
