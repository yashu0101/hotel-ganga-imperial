import Link from "next/link";
import type { CSSProperties } from "react";
import { SITE_CONFIG, RESTAURANT_NAME } from "@/lib/config";
import { sameNumber, telHref, whatsappHref } from "@/lib/contact";
import { getSettings } from "@/lib/db";
import { REQUEST_COPY } from "@/lib/request-copy";
import Icon, { NewTabNote } from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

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

/** A column heading: small brass label in the body font. */
const HEADING = "mb-4 font-sans text-xs leading-tight font-bold tracking-[0.08em] text-brass";
/** A link in a column: 36px rows on desktop, 44px tap targets on touch screens. */
const LINK = "min-h-9 text-foreground no-underline hover:underline max-md:min-h-11";
/** A link list: 4px apart on desktop; on touch screens the 44px rows already space them. */
const LIST = "grid list-none gap-1 max-md:gap-0";
/**
 * A "Reach us" link: the icon in its own column, so a second line (the "calls and WhatsApp" note) lines up with the
 * text rather than running under the icon.
 */
const REACH_LINK = cn(LINK, "inline-grid grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-2");

// The hotel's name rendered letter by letter so it can ripple like the river on hover.
function Letters() {
  return NAME.split("").map((ch, i) => (
    <span key={i} style={{ "--i": i } as CSSProperties}>
      {/* A plain space collapses inside an inline-block, so the gap between the words is a no-break space. */}
      {ch === " " ? "\u00a0" : ch}
    </span>
  ));
}

/** The wordmark's type. The size is the design's own fluid value (no step of the type scale reaches 8.4rem). */
const MARK =
  "footer-mark flex max-w-none justify-center font-heading text-[length:clamp(2.3rem,12vw,8.4rem)] leading-none font-normal tracking-[0.01em] whitespace-pre";

/**
 * Shared by every guest page but /book. Only configured contact details and approved times are shown; missing
 * ones are listed in the admin launch checklist instead. `invite` (the "A stay to look forward to" block with its
 * request button) is left out on pages that already end with their own night request panel.
 */
export default async function Footer({ invite = true }: { invite?: boolean }) {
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
    <footer
      className={cn(
        "night bg-night-deep text-sm print:hidden",
        // With the invite, the footer opens with a section's breathing room; in the dark theme the page around it
        // is night-coloured too, so it gets an edge. Without the invite it follows the page's own night panel:
        // no second helping of padding, just the edge.
        invite ? "pt-section theme-dark:border-t theme-dark:border-night-line" : "border-t border-night-line",
      )}
    >
      {invite && (
        <>
          {/* The rule under the invite stays inside the page width, like the columns below it. */}
          <Container className="grid grid-cols-1 items-end gap-x-12 gap-y-4 pb-12 md:grid-cols-[minmax(0,1fr)_auto]">
            <h2 className="text-3xl md:col-span-2">A stay to look forward to.</h2>
            <p className="m-0 text-base text-muted-foreground">
              Share your dates or celebration plans and the hotel replies with availability and a price.{" "}
              {REQUEST_COPY.noPayment}
            </p>
            <Button asChild className="justify-self-start">
              <Link href="/book" data-reserve-cta>
                Request a stay
              </Link>
            </Button>
          </Container>
          <Container>
            <Separator className="bg-night-line" />
          </Container>
        </>
      )}

      <Container className="grid gap-6 py-12 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
        <nav aria-label="Stay with us">
          <h3 className={HEADING}>Stay</h3>
          <ul className={LIST}>
            {STAY.map(link => (
              <li key={link.href}>
                <Link className={cn(LINK, "inline-flex items-center")} href={link.href}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Help">
          <h3 className={HEADING}>Help</h3>
          <ul className={LIST}>
            {HELP.map(link => (
              <li key={link.href}>
                <Link className={cn(LINK, "inline-flex items-center")} href={link.href}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h3 className={HEADING}>Reach us</h3>
          {c.address && <address className="mb-3 leading-normal text-muted-foreground">{c.address}</address>}
          <ul className={LIST}>
            {phones.map(phone => (
              <li key={phone}>
                <a className={REACH_LINK} href={telHref(phone)}>
                  <Icon name="phone" />
                  {/* The number never breaks inside; the note goes on its own line under it. */}
                  <span className="num whitespace-nowrap">{phone}</span>
                  {whatsapp && sameNumber(phone, c.whatsapp) && (
                    <span className="col-start-2 text-xs text-muted-foreground"> calls and WhatsApp</span>
                  )}
                </a>
              </li>
            ))}
            {whatsapp && (
              <li>
                <a className={REACH_LINK} href={whatsapp} target="_blank" rel="noreferrer">
                  <Icon name="chat" />
                  <span>
                    Chat on WhatsApp
                    <NewTabNote />
                  </span>
                </a>
              </li>
            )}
            {c.email && (
              <li>
                <a className={REACH_LINK} href={"mailto:" + c.email}>
                  <Icon name="mail" />
                  <span className="wrap-anywhere">{c.email}</span>
                </a>
              </li>
            )}
            {c.mapEmbedUrl && (
              <li>
                <a className={REACH_LINK} href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                  <Icon name="pin" />
                  <span>
                    Get directions
                    <NewTabNote />
                  </span>
                </a>
              </li>
            )}
          </ul>
        </div>
        {hours.length > 0 && (
          <div>
            <h3 className={HEADING}>Hours</h3>
            <dl className="grid gap-3">
              {hours.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="num">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Container>

      {/* The name and its reflection on the river: the site's one decorative flourish. The gradient letters, the
          mirrored reflection and the hover ripple are custom CSS (site.css: .footer-mark span, .footer-reflection,
          .footer-river:hover). */}
      <div className="footer-river overflow-hidden border-t border-night-line pt-8 select-none" aria-hidden="true">
        <Container>
          <p className={cn(MARK, "m-0")}>
            <Letters />
          </p>
          {/* No margin class here: .footer-reflection sets the negative margins that tuck the reflection under. */}
          <p className={cn(MARK, "footer-reflection")}>
            <Letters />
          </p>
        </Container>
      </div>

      {/* The bottom padding clears the phone bar (--bar-h is 0 where there is no bar). */}
      <Container className="flex flex-wrap justify-between gap-x-8 gap-y-2 pt-6 pb-[calc(2rem+var(--bar-h))] text-xs text-muted-foreground [&>p]:m-0">
        <p>
          © {new Date().getFullYear()} {settings.legalEntity || SITE_CONFIG.hotelName}
        </p>
        <p>
          Rates are indicative and before GST. Cancellation and payment terms come with the hotel&apos;s reply to your
          request.
        </p>
      </Container>
    </footer>
  );
}
