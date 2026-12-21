import Link from "next/link";
import { HOTEL_TAGLINE, PHONE_PURPOSES, RESTAURANT_FULL_NAME, SITE_CONFIG } from "@/lib/config";
import { phonePurpose, sameNumber, telHref, whatsappHref } from "@/lib/contact";
import { getSettings, getTeamMembers } from "@/lib/db";
import { REQUEST_COPY } from "@/lib/request-copy";
import Icon, { NewTabNote } from "@/components/ui/icon";
import { CONTACT_ICON } from "@/components/layout/ContactActions";
import { GOLD_NAME } from "@/components/layout/gold-name";
import SocialLinks from "@/components/layout/SocialLinks";
import ThemeToggle from "@/components/layout/ThemeToggle";
import BackToTop from "@/components/layout/BackToTop";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const EXPLORE = [
  { href: "/", label: "Home" },
  { href: "/rooms", label: "Rooms and suites" },
  { href: "/#services", label: "Services" },
  { href: "/dining", label: RESTAURANT_FULL_NAME },
  { href: "/banquet", label: "Banquet halls" },
  { href: "/banquet/packages", label: "Banquet packages" },
  // The founder and the team open the Contact page.
  { href: "/contact", label: "Our team" },
];
const GUEST_INFORMATION = [
  { href: "/guest-information", label: "Policies" },
  { href: "/guest-information#faq-heading", label: "FAQs" },
  { href: "/track", label: "Track your request" },
  { href: "/contact#contact-details", label: "Contact and directions" },
  { href: "/privacy", label: "Privacy notice" },
];
const LEGAL = [
  { href: "/privacy", label: "Privacy notice" },
  { href: "/guest-information", label: "Policies" },
];

/** A column heading: a small champagne label. */
const HEADING = "eyebrow mt-0 mb-5 text-champagne-light";
/**
 * A link in a column: 36px rows on desktop, 44px tap targets on touch screens. On hover and keyboard focus it turns
 * champagne and the underline of its words (SWEEP) sweeps in from the left; a contact icon also tilts (CONTACT_ICON).
 */
const LINK =
  "group group/contact min-h-9 text-foreground no-underline transition-colors duration-200 ease-out hover:text-brand focus-visible:text-brand max-md:min-h-11";
/** The words of a footer link: their underline sweeps in (only as wide as the words, so never past them). */
const SWEEP = "m-sweep justify-self-start";
/** A link list: 4px apart on desktop; on touch screens the 44px rows already space them. */
const LIST = "m-0 grid list-none gap-1 p-0 max-md:gap-0";
/**
 * A contact link: the icon in its own column, so a phone's label (the line above its number) lines up with the text
 * rather than running over the icon.
 */
const REACH_LINK = cn(LINK, "inline-grid grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-2.5");

type FooterPhone = { phone: string; label: string };

/**
 * The numbers under Contact, each once, with who answers it: the hotel's own lines first, labelled from PHONE_PURPOSES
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

function LinkList({ links }: { links: { href: string; label: string }[] }) {
  return (
    <ul className={LIST}>
      {links.map(link => (
        <li key={link.href + link.label}>
          <Link className={cn(LINK, "inline-flex items-center")} href={link.href}>
            <span className={SWEEP}>{link.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * The footer's closing invitation, on forest green: a large heading on the left, and on the right a line about the
 * hotel, the view's one filled button and a smaller second way in. On most pages the button explores the rooms and the
 * link sends a request; on /rooms (`request`) the button sends the request and there is no second link.
 */
function Invite({ primary }: { primary: "rooms" | "request" }) {
  return (
    <section aria-labelledby="footer-invite-heading" className="theme-dark:border-t theme-dark:border-night-line">
      <Container className="grid gap-x-16 gap-y-8 pt-[clamp(5.5rem,4rem+5vw,8rem)] pb-[clamp(4.5rem,3.25rem+4vw,7rem)] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end">
        <div data-reveal="head">
          <p className="eyebrow m-0 text-champagne-light">Your next escape awaits</p>
          <h2 id="footer-invite-heading" className="mt-6 mb-0 max-w-[11ch] text-6xl leading-[1.02] tracking-[-0.01em]">
            Your next <em className="text-champagne-light italic">escape</em> begins here.
          </h2>
        </div>
        <div data-reveal-group="up" className="grid max-w-[27rem] justify-items-start gap-6">
          <p className="m-0 text-base text-muted-foreground">
            Rooms, the {RESTAURANT_FULL_NAME} and banquet halls in Sarnath. Send us your dates and we will reply with
            availability and a quote. {REQUEST_COPY.noPayment}
          </p>
          {/* The view's one filled button (data-reserve-cta: the phone bar's own steps aside while it is on screen). */}
          <Button asChild size="lg" className="group max-sm:w-full">
            {primary === "rooms" ? (
              <Link href="/rooms" data-reserve-cta>
                Explore our rooms
                <Icon name="arrow-right" className="m-nudge" />
              </Link>
            ) : (
              <Link href="/book" data-reserve-cta>
                Request a stay
                <Icon name="arrow-right" className="m-nudge" />
              </Link>
            )}
          </Button>
          {primary === "rooms" && (
            <p className="m-0 text-sm text-muted-foreground">
              Ready with dates?{" "}
              <Link
                href="/book"
                className="group inline-flex min-h-11 items-center gap-2 font-label font-semibold text-brand no-underline"
              >
                <span className="m-sweep">Request a stay</span>
                <Icon name="arrow-right" className="m-nudge" />
              </Link>
            </p>
          )}
        </div>
      </Container>
      <Container>
        <Separator data-reveal="draw" className="bg-champagne/35" />
      </Container>
    </section>
  );
}

/**
 * Shared by every guest page but /book: the closing invitation on forest green, then on deep forest the hotel's name,
 * the links, the contacts and the small print. Only configured contact details, social pages and approved times are
 * shown; missing ones are listed in the admin launch checklist instead. `invite` is left out (`false`) on pages that
 * already end with their own request band (InviteBand), and is `request` on /rooms, where exploring the rooms would
 * lead back to the same page.
 */
export default async function Footer({ invite = true }: { invite?: boolean | "request" }) {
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
        // m-open: the forest panel widens to the full page as it scrolls in (motion.css block 12).
        "night m-open text-sm print:hidden",
        // Without the invitation the footer follows the page's own forest request band: a champagne hairline and the
        // deeper green set the two apart.
        !invite && "border-t border-champagne/30",
      )}
    >
      {invite && <Invite primary={invite === "request" ? "request" : "rooms"} />}

      <div className="bg-night-deep">
        {/* Below the fold the columns drift up in turn, then the hairline draws across and the small print fades in. */}
        <Container
          data-reveal-group="up"
          className="grid gap-x-12 gap-y-12 pt-16 pb-14 sm:grid-cols-[repeat(auto-fit,minmax(12.5rem,1fr))] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.25fr)] lg:pt-22 lg:pb-16"
        >
          <div className="sm:col-span-full lg:col-span-1">
            {/* Gold leaf across the whole name (GOLD_NAME), "Imperial" still in italic, catching the light on hover and
                focus like the navbar's (`group`). The gold is on an inline span, not the link: where the name wraps
                onto two lines the link's box is the column's full width, but an inline span's background runs along
                its own words as if they were one line, so the glint crosses "Ganga" and carries on through "Imperial"
                in reading order at the navbar's pace. The end padding keeps the italic's last stroke inside the gold;
                the duration is the glow's fade back out. */}
            <Link
              href="/"
              className="group inline-block font-heading text-[length:clamp(2.5rem,1.9rem+1.6vw,3.375rem)] leading-[1.05] no-underline"
            >
              <span className={cn("pe-[0.08em]", GOLD_NAME, "duration-450 ease-(--m-ease)")}>
                Ganga <em className="italic">Imperial</em>
              </span>
            </Link>
            <p className="eyebrow mt-4 mb-0 text-champagne-light">{HOTEL_TAGLINE}</p>
            <p className="mt-5 mb-0 max-w-[34ch] text-muted-foreground">
              A hotel in Sarnath, Varanasi, with its own multi-cuisine restaurant and banquet halls.
            </p>
            <SocialLinks className="mt-7" />
          </div>

          <nav aria-label="Explore">
            <h3 className={HEADING}>Explore</h3>
            <LinkList links={EXPLORE} />
          </nav>

          <div>
            <nav aria-label="Guest information">
              <h3 className={HEADING}>Guest information</h3>
              <LinkList links={GUEST_INFORMATION} />
            </nav>
            {hours.length > 0 && (
              <dl className="mt-8 mb-0 grid gap-3">
                {hours.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="num m-0">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div>
            <h3 className={HEADING}>Contact</h3>
            {c.address && (
              <address className="mb-4 max-w-[30ch] leading-normal text-muted-foreground not-italic">
                {c.address}
              </address>
            )}
            <ul className={LIST}>
              {phones.map(({ phone, label }) => (
                <li key={phone}>
                  {/* A little room above and below, so each label reads with the number under it, not the one above. */}
                  <a className={cn(REACH_LINK, label && "py-1")} href={telHref(phone)}>
                    {/* Who answers, on its own line above the number and read before it ("Front desk", then the
                        number); the icon sits beside the number. The trailing space keeps the two apart in the
                        link's name. */}
                    {label && <span className="col-start-2 text-xs text-muted-foreground">{label} </span>}
                    <Icon name="phone" className={cn(CONTACT_ICON, "text-champagne-light", label && "row-start-2")} />
                    {/* The number never breaks inside. */}
                    <span className={cn("num whitespace-nowrap", SWEEP, label && "row-start-2")}>{phone}</span>
                  </a>
                </li>
              ))}
              {whatsapp && (
                <li>
                  <a className={REACH_LINK} href={whatsapp} target="_blank" rel="noreferrer">
                    <Icon name="chat" className={cn(CONTACT_ICON, "text-champagne-light")} />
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
                    <Icon name="mail" className={cn(CONTACT_ICON, "text-champagne-light")} />
                    <span className={cn("wrap-anywhere", SWEEP)}>{c.email}</span>
                  </a>
                </li>
              )}
              {c.mapEmbedUrl && (
                <li>
                  <a className={REACH_LINK} href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                    <Icon name="pin" className={cn(CONTACT_ICON, "text-champagne-light")} />
                    <span className={SWEEP}>
                      Get directions
                      <NewTabNote />
                    </span>
                  </a>
                </li>
              )}
            </ul>
          </div>
        </Container>

        <Container>
          <Separator data-reveal="draw" className="bg-sand/15" />
        </Container>
        {/* The bottom padding clears the phone bar (--bar-h is 0 where there is no bar). */}
        <Container data-reveal="fade" className="pt-6 pb-[calc(2rem+var(--bar-h))] text-xs text-muted-foreground">
          <p className="m-0">
            Rates are indicative and before GST. Cancellation and payment terms are confirmed in our reply to your
            request.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 max-sm:flex-col max-sm:items-start">
            <p className="m-0">
              © {new Date().getFullYear()} {settings.legalEntity || SITE_CONFIG.hotelName}
            </p>
            <nav aria-label="Legal">
              <ul className="m-0 flex list-none flex-wrap gap-x-5 p-0">
                {LEGAL.map(link => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-9 items-center text-muted-foreground no-underline transition-colors duration-200 hover:text-brand focus-visible:text-brand max-md:min-h-11"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <p className="eyebrow m-0 text-champagne-light">{HOTEL_TAGLINE}</p>
            {/* The light/dark switch lives here and in the menu: the navbar keeps only the name, the links and the
                request button. */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <ThemeToggle withLabel className="w-auto" />
              <BackToTop />
            </div>
          </div>
        </Container>
      </div>
    </footer>
  );
}
