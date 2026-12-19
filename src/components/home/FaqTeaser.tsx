import Link from "next/link";
import { Disclosure, DisclosureList } from "@/components/ui/disclosure";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { GUEST_FAQS } from "@/lib/hotel-content";

/** The questions most guests ask before sending a request: whether it is confirmed, charged, and final. */
const FIRST = GUEST_FAQS.slice(0, 3);

/** Home page: three answers, then the full list on /guest-information. */
export default function FaqTeaser() {
  return (
    <Section aria-labelledby="faq-heading">
      {/* The heading is a grid child: the grid gap alone spaces it from the questions (32px stacked, 48px apart). */}
      <Container className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start md:gap-12">
        <SectionHeader className="mb-0 max-sm:mb-0">
          <h2 id="faq-heading">Before you send a request</h2>
          <p>
            Check-in times, hotel policies and answers to other common questions are on our{" "}
            <Link href="/guest-information">Policies and FAQs</Link> page.
          </p>
        </SectionHeader>
        {/* The questions drift up one by one (each row is revealed, so don't wrap this list in another reveal). */}
        <DisclosureList data-reveal-group="up">
          {FIRST.map(f => (
            <Disclosure key={f.question} summary={f.question}>
              <p>{f.answer}</p>
            </Disclosure>
          ))}
        </DisclosureList>
      </Container>
    </Section>
  );
}
