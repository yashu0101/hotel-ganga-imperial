import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { Disclosure, DisclosureList } from "@/components/ui/disclosure";
import { Container, Section } from "@/components/ui/section";
import { ROOM_REQUEST } from "@/lib/navigation";
import { GUEST_FAQS } from "@/lib/hotel-content";
import { getSettings } from "@/lib/db";
import { REQUEST_COPY } from "@/lib/request-copy";

export const metadata = {
  ...canonical("/guest-information"),
  title: "Policies and FAQs | Hotel Ganga Imperial, Sarnath, Varanasi",
  description:
    "Check-in and check-out times, cancellation, payment, children, ID and accessibility at Hotel Ganga Imperial, Sarnath, plus how reservation requests work.",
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

      {/* Motion (motion.css): below the fold, the headings, the explainer and each policy row rise in as they come
          into view (the FAQ rows are the Disclosure component's own); a brass hairline draws under a policy row on
          hover. */}
      <Section aria-labelledby="policies-heading">
        <Container className="grid items-start gap-12 md:grid-cols-2 lg:gap-16">
          <div>
            <h2 id="policies-heading" className="mb-6 text-2xl" data-reveal="up">
              Stay policies
            </h2>
            {/* Not an Alert: it is standing information, and an alert role would be announced on load. */}
            <div className="mb-6 border-l-3 border-brand bg-card p-6" data-reveal="up">
              <h3 className="mb-2 font-sans text-base leading-tight font-bold">Reservation requests, explained</h3>
              <p className="mb-0 text-sm text-muted-foreground">
                Sending the form saves a request for the hotel to review. {REQUEST_COPY.notHeld} The hotel replies with
                availability, the price and the terms.
              </p>
            </div>
            {policies.length > 0 && (
              <dl className="border-t" data-reveal-group="up">
                {policies.map(([label, value]) => (
                  // Label beside value; stacked on phones and in the narrow two-column layout (901–1100px).
                  <div
                    key={label}
                    className="relative m-rule grid grid-cols-[minmax(7rem,12.5rem)_minmax(0,1fr)] items-baseline gap-x-4 border-b py-3 max-sm:grid-cols-1 max-sm:gap-1 md:max-lg:grid-cols-1 md:max-lg:gap-1"
                  >
                    <dt className="font-bold text-muted-foreground">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <div>
            <h2 id="faq-heading" className="mb-6 text-2xl" data-reveal="up">
              Frequently asked questions
            </h2>
            <DisclosureList>
              {GUEST_FAQS.map(f => (
                <Disclosure key={f.question} summary={f.question}>
                  <p>{f.answer}</p>
                </Disclosure>
              ))}
            </DisclosureList>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3" data-reveal="up">
              <Button asChild>
                <Link href={ROOM_REQUEST.href} data-reserve-cta>
                  {ROOM_REQUEST.label}
                </Link>
              </Button>
              <Button asChild variant="link">
                <Link href="/contact">Contact and directions</Link>
              </Button>
            </div>
          </div>
        </Container>
      </Section>
    </InteriorShell>
  );
}
