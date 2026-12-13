import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import { ROOM_REQUEST } from "@/lib/navigation";
import { GUEST_FAQS } from "@/lib/hotel-content";
import { getSettings } from "@/lib/db";
import { REQUEST_COPY } from "@/lib/request-copy";

export const metadata = {
  ...canonical("/guest-information"),
  title: "Policies and FAQs | Hotel Ganga Imperial, Sarnath, Varanasi",
  description:
    "Check-in and check-out times, cancellation, payment, children, identification and accessibility at Hotel Ganga Imperial, Sarnath, plus how reservation requests work.",
};
// Policies are edited under Admin → Settings: static, refreshed every 5 minutes and right after a change.
export const revalidate = 300;

export default async function Guide() {
  const info = await getSettings();
  const policies = (
    [
      ["Check-in", info.checkIn],
      ["Check-out", info.checkOut],
      ["Cancellation", info.cancellation],
      ["Deposits and payments", info.deposits],
      ["Children and extra beds", info.children],
      ["Identification", info.identification],
      ["Accessibility", info.accessibility],
      ["Reply time", info.responseTime],
    ] as const
  ).filter(([, value]) => value.trim());
  return (
    <InteriorShell>
      <PageIntro title="Policies and FAQs">
        <p>
          Practical information for planning your stay. The exact terms for your dates come with the hotel&apos;s reply.
        </p>
      </PageIntro>

      <section className="section guide" aria-labelledby="policies-heading">
        <div className="wrap guide-grid">
          <div>
            <h2 id="policies-heading">Stay policies</h2>
            <div className="request-explainer">
              <h3>Reservation requests, explained</h3>
              <p>
                Sending the form saves a request for the hotel to review. {REQUEST_COPY.notHeld} The hotel replies with
                availability, the price and the terms.
              </p>
            </div>
            {policies.length > 0 && (
              <dl className="policy-list">
                {policies.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <div>
            <h2 id="faq-heading">Frequently asked questions</h2>
            <div className="faq-list">
              {GUEST_FAQS.map(f => (
                <details key={f.question}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
            <div className="actions guide-actions">
              <Link className="btn btn-solid" href={ROOM_REQUEST.href} data-reserve-cta>
                {ROOM_REQUEST.label}
              </Link>
              <Link className="text-link" href="/contact">
                Contact and directions
              </Link>
            </div>
          </div>
        </div>
      </section>
    </InteriorShell>
  );
}
