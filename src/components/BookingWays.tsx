import Link from "next/link";
import Icon, { NewTabNote } from "@/components/Icon";
import { CONTACT_ICON } from "@/components/ContactActions";
import { Section, Container, SectionHeader } from "@/components/ui/section";
import { Button } from "@/components/ui/button";
import type { ReserveAction } from "@/lib/types";
import { SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";

/** The request form for each kind of booking, named as the form's own heading names it. */
export const CELEBRATION_REQUEST: ReserveAction = { href: "/book?type=banquet", label: "Plan your celebration" };
export const DINING_REQUEST: ReserveAction = { href: "/book?type=dining", label: "Plan a meal with us" };

// One width for the three options' buttons, so their left edges line up beside the text (full width ≤900px).
const OPTION_BUTTON = "max-md:w-full md:w-64";
// One option: on hover or keyboard focus anywhere in it, a brass hairline draws along its foot (m-rule) and its
// contact icon tilts (CONTACT_ICON).
const OPTION = "group group/contact m-rule relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6";

/**
 * Every way to book from a page (/celebrations, /dining): the request form, then the front desk's phone and
 * WhatsApp, then email. The three are alternatives, not steps. A contact detail that isn't configured is left out.
 * A night panel, so its one filled button is the page's closing action. Bookings are requests: the copy never
 * promises availability or confirmation.
 */
export default function BookingWays({
  heading,
  lead,
  ready,
  request,
  whatsappText,
}: {
  heading: string;
  lead: string;
  /** What to have ready, whichever way the guest books. */
  ready: string[];
  request: { href: string; label: string; text: string };
  whatsappText: string;
}) {
  const c = SITE_CONFIG.contact;
  const tel = telHref(c.phone),
    whatsapp = whatsappHref(c.whatsapp, whatsappText);
  return (
    // In the dark theme the page is the night colour too, so the panel gets a top edge to stand apart.
    <Section
      night
      id="book"
      aria-labelledby="booking-ways-heading"
      className="theme-dark:border-t theme-dark:border-night-line"
    >
      <Container className="grid items-start gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-12">
        <div>
          <SectionHeader className="mb-8">
            <h2 id="booking-ways-heading">{heading}</h2>
            <p>{lead}</p>
          </SectionHeader>
          {/* Below the fold: the list follows the heading in, item by item, then each way to book drifts up in turn. */}
          <h3 data-reveal="up" className="mb-3 text-base leading-tight">
            Have these ready
          </h3>
          <ul data-reveal-group="up" className="grid list-none gap-2 text-muted-foreground">
            {ready.map(item => (
              // A brass diamond with the text hanging beside it, so a wrapped line stays clear of the bullet.
              <li
                key={item}
                className="grid grid-cols-[5px_minmax(0,1fr)] gap-3 before:mt-[0.6em] before:size-[5px] before:rotate-45 before:bg-brass before:content-['']"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <ul data-reveal-group="up" className="list-none divide-y border-y">
            <li className={OPTION}>
              {/* basis-65 = 260px: below that the button moves under the text. */}
              <div className="grow basis-65">
                <h3>Send a request online</h3>
                <p className="mt-1 mb-0 text-sm text-muted-foreground">{request.text}</p>
              </div>
              <Button asChild className={OPTION_BUTTON}>
                <Link href={request.href} data-reserve-cta>
                  {request.label}
                </Link>
              </Button>
            </li>
            {tel && (
              <li className={OPTION}>
                <div className="grow basis-65">
                  <h3>Call the front desk</h3>
                  <p className="mt-1 mb-0 text-sm text-muted-foreground">Talk your plans through with the team.</p>
                </div>
                <Button asChild variant="outline" className={OPTION_BUTTON}>
                  <a href={tel}>
                    <Icon name="phone" className={CONTACT_ICON} />
                    Call <span className="num">{c.phone}</span>
                  </a>
                </Button>
              </li>
            )}
            {whatsapp && (
              <li className={OPTION}>
                <div className="grow basis-65">
                  <h3>Message on WhatsApp</h3>
                  <p className="mt-1 mb-0 text-sm text-muted-foreground">
                    Send your date and guest count in a message.
                  </p>
                </div>
                <Button asChild variant="outline" className={OPTION_BUTTON}>
                  <a href={whatsapp} target="_blank" rel="noreferrer">
                    <Icon name="chat" className={CONTACT_ICON} />
                    Open WhatsApp
                    <NewTabNote />
                  </a>
                </Button>
              </li>
            )}
          </ul>
          {c.email && (
            <p data-reveal="fade" className="mt-4 mb-0 text-sm text-muted-foreground">
              Prefer email? Write to <a href={"mailto:" + c.email}>{c.email}</a>.
            </p>
          )}
        </div>
      </Container>
    </Section>
  );
}
