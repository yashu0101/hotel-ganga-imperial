import Link from "next/link";
import type { CSSProperties } from "react";
import { PHONE_PURPOSES, RESTAURANT_FULL_NAME, SITE_CONFIG } from "@/lib/config";
import { phonePurpose, sameNumber, telHref, whatsappHref } from "@/lib/contact";
import { getSettings, getTeamMembers } from "@/lib/db";
import { REQUEST_COPY } from "@/lib/request-copy";
import Icon, { NewTabNote } from "@/components/ui/icon";
import { CONTACT_ICON } from "@/components/layout/ContactActions";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const NAME = "Ganga Imperial";

const STAY = [
  { href: "/rooms", label: "Rooms and suites" },
  { href: "/dining", label: RESTAURANT_FULL_NAME },
  { href: "/banquet", label: "Banquet halls" },
  { href: "/banquet/packages", label: "Banquet packages" },
];
const HELP = [
  { href: "/guest-information", label: "Policies and FAQs" },
  { href: "/track", label: "Track your request" },
  { href: "/contact", label: "Contact and directions" },
  { href: "/privacy", label: "Privacy notice" },
];

/** A column heading: small champagne label in the body font. */
const HEADING = "eyebrow mb-4 text-champagne";
/**
 * A link in a column: 36px rows on desktop, 44px tap targets on touch screens. On hover and keyboard focus it turns
 * gold and the underline of its words (SWEEP) sweeps in from the left; a "Reach us" icon also tilts (CONTACT_ICON).
 */
const LINK =
  "group group/contact min-h-9 text-foreground no-underline transition-colors duration-200 ease-out hover:text-champagne focus-visible:text-champagne max-md:min-h-11";
/** The words of a footer link: their underline sweeps in (only as wide as the words, so never past them). */
const SWEEP = "m-sweep justify-self-start";
/** A link list: 4px apart on desktop; on touch screens the 44px rows already space them. */
const LIST = "grid list-none gap-1 max-md:gap-0";
/**
 * A "Reach us" link: the icon in its own column, so a phone's label (the line above its number) lines up with the
 * text rather than running over the icon.
 */
const REACH_LINK = cn(LINK, "inline-grid grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-2");

type FooterPhone = { phone: string; label: string };

/**
 * The numbers in "Reach us", each once, with who answers it: the hotel's own lines first, labelled from PHONE_PURPOSES
 * like the Contact page ("Front desk · calls and WhatsApp", "Reservations"), then everyone on the team shown on the
 * site with a number of their own, labelled with their role ("General Manager"), in the team's order. Staff take a
 * person out of the footer by hiding their card or clearing its number (Admin → Team).
 */
function footerPhones(
  hotel: string[],
  whatsapp: string,
  team: { active: boolean; phone: string; role: string; whatsapp: boolean }[],
): FooterPhone[] {
  const note = (purpose: string, chat: boolean) =>
    chat ? (purpose ? `${purpose} · calls and WhatsApp` : "Calls and WhatsApp") : purpose;
  const listed: FooterPhone[] = [];
  const add = (phone: string, label: string) => {
    if (telHref(phone) && !listed.some(p => sameNumber(p.phone, phone))) listed.push({ phone, label });
  };
  for (const phone of hotel) add(phone, note(phonePurpose(phone, PHONE_PURPOSES), sameNumber(phone, whatsapp)));
  for (const m of team) if (m.active) add(m.phone, note(m.role.trim(), m.whatsapp));
  return listed;
}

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
  const [settings, team] = await Promise.all([getSettings(), getTeamMembers()]);
  const c = SITE_CONFIG.contact;
  const whatsapp = whatsappHref(c.whatsapp);
  const phones = footerPhones([c.phone, c.phone2, c.phone3], whatsapp ? c.whatsapp : "", team);
  const hours = (
    [
      ["Check-in", settings.checkIn],
      ["Check-out", settings.checkOut],
      ["Restaurant", settings.restaurantHours],
    ] as const
  ).filter(([, value]) => value.trim());
  return (
    <footer
      className={cn(
        // A charcoal night panel: ivory words, champagne accents.
        "night charcoal text-sm print:hidden",
        // With the invite, the footer opens with a section's breathing room; in the dark theme the page around it
        // is dark too, so it gets an edge. Without the invite it follows the page's own forest request panel: no
        // second helping of padding, just a champagne hairline between the two.
        invite ? "pt-section theme-dark:border-t theme-dark:border-night-line" : "border-t border-champagne/30",
      )}
    >
      {/* Below the fold: the invite's heading, text and button drift up in turn, the rule under it draws across,
          then the columns, the wordmark rising out of the river and the small print follow as they come into view. */}
      {invite && (
        <>
          <Container
            data-reveal-group="up"
            className="grid grid-cols-1 items-end gap-x-12 gap-y-4 pb-12 md:grid-cols-[minmax(0,1fr)_auto]"
          >
            <h2 className="text-4xl md:col-span-2">A stay to look forward to</h2>
            <p className="m-0 text-base text-muted-foreground">
              Send us your dates or banquet plans and we will reply with availability and a quote.{" "}
              {REQUEST_COPY.noPayment}
            </p>
            <Button asChild className="justify-self-start">
              <Link href="/book" data-reserve-cta>
                Request a stay
              </Link>
            </Button>
          </Container>
          <Separator data-reveal="draw" className="bg-night-line" />
        </>
      )}

      <Container data-reveal-group="up" className="grid gap-6 py-12 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
        <nav aria-label="Stay with us">
          <h3 className={HEADING}>Stay</h3>
          <ul className={LIST}>
            {STAY.map(link => (
              <li key={link.href}>
                <Link className={cn(LINK, "inline-flex items-center")} href={link.href}>
                  <span className={SWEEP}>{link.label}</span>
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
                  <span className={SWEEP}>{link.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h3 className={HEADING}>Reach us</h3>
          {c.address && <address className="mb-3 leading-normal text-muted-foreground">{c.address}</address>}
          <ul className={LIST}>
            {phones.map(({ phone, label }) => (
              <li key={phone}>
                {/* A little room above and below, so each label reads with the number under it, not the one above. */}
                <a className={cn(REACH_LINK, label && "py-1")} href={telHref(phone)}>
                  {/* Who answers, on its own line above the number and read before it ("Front desk", then the
                      number); the icon sits beside the number. The trailing space keeps the two apart in the
                      link's name. */}
                  {label && <span className="col-start-2 text-xs text-muted-foreground">{label} </span>}
                  <Icon name="phone" className={cn(CONTACT_ICON, label && "row-start-2")} />
                  {/* The number never breaks inside. */}
                  <span className={cn("num whitespace-nowrap", SWEEP, label && "row-start-2")}>{phone}</span>
                </a>
              </li>
            ))}
            {whatsapp && (
              <li>
                <a className={REACH_LINK} href={whatsapp} target="_blank" rel="noreferrer">
                  <Icon name="chat" className={CONTACT_ICON} />
                  <span className={SWEEP}>
                    Chat on WhatsApp
                    <NewTabNote />
                  </span>
                </a>
              </li>
            )}
            {c.email && (
              <li>
                <a className={REACH_LINK} href={"mailto:" + c.email}>
                  <Icon name="mail" className={CONTACT_ICON} />
                  <span className={cn("wrap-anywhere", SWEEP)}>{c.email}</span>
                </a>
              </li>
            )}
            {c.mapEmbedUrl && (
              <li>
                <a className={REACH_LINK} href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                  <Icon name="pin" className={CONTACT_ICON} />
                  <span className={SWEEP}>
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
          .footer-river:hover). As it comes into view the name rises out of the water (unveiled from its foot) and
          its reflection fades in with it. The reflection's fade is on a plain box round it: the reflection keeps its
          own transform (the mirroring) and its 30% opacity, and its negative margins still collapse through the box. */}
      <div className="footer-river overflow-hidden border-t border-night-line pt-8 select-none" aria-hidden="true">
        <Container>
          <p data-reveal="unveil" className={cn(MARK, "m-0")}>
            <Letters />
          </p>
          <div data-reveal="fade" data-reveal-delay="250">
            {/* No margin class here: .footer-reflection sets the negative margins that tuck the reflection under. */}
            <p className={cn(MARK, "footer-reflection")}>
              <Letters />
            </p>
          </div>
        </Container>
      </div>

      {/* The bottom padding clears the phone bar (--bar-h is 0 where there is no bar). */}
      <Container
        data-reveal="fade"
        className="flex flex-wrap justify-between gap-x-8 gap-y-2 pt-6 pb-[calc(2rem+var(--bar-h))] text-xs text-muted-foreground [&>p]:m-0"
      >
        <p>
          © {new Date().getFullYear()} {settings.legalEntity || SITE_CONFIG.hotelName}
        </p>
        <p>
          Rates are indicative and before GST. Cancellation and payment terms are confirmed in our reply to your
          request.
        </p>
        {/* The light/dark switch lives here and in the menu: the navbar keeps only the name, the links and the
            request button. */}
        <ThemeToggle withLabel className="w-auto" />
      </Container>
    </footer>
  );
}
