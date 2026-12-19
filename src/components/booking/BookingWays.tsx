import Link from "next/link";
import Icon, { NewTabNote } from "@/components/ui/icon";
import InviteBand from "@/components/layout/InviteBand";
import { CONTACT_ICON } from "@/components/layout/ContactActions";
import { Button } from "@/components/ui/button";
import type { ReserveAction } from "@/lib/types";
import { SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";

/** The request form for each kind of booking, named as the form's own heading names it. */
export const BANQUET_REQUEST: ReserveAction = { href: "/book?type=banquet", label: "Plan your banquet" };
export const DINING_REQUEST: ReserveAction = { href: "/book?type=dining", label: "Plan a meal with us" };

/**
 * Every way to book from a page (/banquet, /dining, a hall's page), as the closing band (InviteBand, `#book`): the
 * request form, a call to the front desk and WhatsApp, side by side as alternatives, then what to have ready and the
 * email address. A contact detail that isn't configured is left out. `filled` makes the request the view's one filled
 * button: on a page without a request panel of its own. Bookings are requests: the copy never promises availability
 * or confirmation.
 */
export default function BookingWays({
  eyebrow,
  heading,
  lead,
  ready,
  request,
  whatsappText,
  filled = false,
  note,
}: {
  eyebrow: string;
  heading: string;
  lead: string;
  /** What to have ready, whichever way the guest books. */
  ready: string[];
  request: ReserveAction;
  whatsappText: string;
  filled?: boolean;
  note?: string;
}) {
  const c = SITE_CONFIG.contact;
  const tel = telHref(c.phone),
    whatsapp = whatsappHref(c.whatsapp, whatsappText);
  return (
    <InviteBand
      id="book"
      headingId="booking-ways-heading"
      eyebrow={eyebrow}
      title={heading}
      lede={lead}
      note={note}
      more={
        <>
          {ready.length > 0 && (
            <div className="mt-10 grid w-full max-w-[720px] justify-items-center gap-4 border-t pt-8">
              <h3 className="eyebrow m-0 text-muted-foreground">Have these ready</h3>
              {/* A champagne diamond before each; they wrap as a centred line, not a list down the page. */}
              <ul className="m-0 flex list-none flex-wrap justify-center gap-x-7 gap-y-2 p-0 text-sm">
                {ready.map(item => (
                  <li
                    key={item}
                    className="inline-flex items-baseline gap-2.5 before:size-[5px] before:shrink-0 before:-translate-y-[0.15em] before:rotate-45 before:bg-champagne before:content-['']"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {c.email && (
            <p className="m-0 mt-6 text-sm text-muted-foreground">
              Prefer email? Write to <a href={"mailto:" + c.email}>{c.email}</a>.
            </p>
          )}
        </>
      }
    >
      <Button asChild variant={filled ? "cta" : "outline"} className="max-sm:w-full">
        <Link href={request.href} data-reserve-cta={filled || undefined}>
          {request.label}
          <Icon name="arrow-right" className="m-nudge" />
        </Link>
      </Button>
      {tel && (
        <Button asChild variant="outline" className="group/contact max-sm:w-full">
          <a href={tel}>
            <Icon name="phone" className={CONTACT_ICON} />
            Call <span className="num">{c.phone}</span>
          </a>
        </Button>
      )}
      {whatsapp && (
        <Button asChild variant="outline" className="group/contact max-sm:w-full">
          <a href={whatsapp} target="_blank" rel="noreferrer">
            <Icon name="chat" className={CONTACT_ICON} />
            WhatsApp
            <NewTabNote />
          </a>
        </Button>
      )}
    </InviteBand>
  );
}
