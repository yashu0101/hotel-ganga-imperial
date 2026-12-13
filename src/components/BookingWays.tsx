import Link from "next/link";
import Icon, { NewTabNote } from "@/components/Icon";
import type { ReserveAction } from "@/lib/types";
import { SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";

/** The request form for each kind of booking, named as the form's own heading names it. */
export const CELEBRATION_REQUEST: ReserveAction = { href: "/book?type=banquet", label: "Plan your celebration" };
export const DINING_REQUEST: ReserveAction = { href: "/book?type=dining", label: "Plan a meal with us" };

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
    <section className="section booking-ways night" id="book" aria-labelledby="booking-ways-heading">
      <div className="wrap booking-ways-grid">
        <div>
          <div className="section-head">
            <h2 id="booking-ways-heading">{heading}</h2>
            <p>{lead}</p>
          </div>
          <h3 className="booking-ways-ready-heading">Have these ready</h3>
          <ul className="booking-ways-ready">
            {ready.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="booking-ways-options">
          <ul>
            <li>
              <div>
                <h3>Send a request online</h3>
                <p>{request.text}</p>
              </div>
              <Link className="btn btn-solid" href={request.href} data-reserve-cta>
                {request.label}
              </Link>
            </li>
            {tel && (
              <li>
                <div>
                  <h3>Call the front desk</h3>
                  <p>Talk your plans through with the team.</p>
                </div>
                <a className="btn btn-line" href={tel}>
                  <Icon name="phone" position="start" />
                  Call <span className="num">{c.phone}</span>
                </a>
              </li>
            )}
            {whatsapp && (
              <li>
                <div>
                  <h3>Message on WhatsApp</h3>
                  <p>Send your date and guest count in a message.</p>
                </div>
                <a className="btn btn-line" href={whatsapp} target="_blank" rel="noreferrer">
                  <Icon name="chat" position="start" />
                  Open WhatsApp
                  <NewTabNote />
                </a>
              </li>
            )}
          </ul>
          {c.email && (
            <p className="booking-ways-email">
              Prefer email? Write to <a href={"mailto:" + c.email}>{c.email}</a>.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
