import Link from "next/link";
import { GUEST_FAQS } from "@/lib/hotel-content";

/** The questions most guests ask before sending a request: whether it is confirmed, charged, and final. */
const FIRST = GUEST_FAQS.slice(0, 3);

/** Home page: three answers, then the full list on /guest-information. */
export default function FaqTeaser() {
  return (
    <section className="section faq-teaser" aria-labelledby="faq-heading">
      <div className="wrap faq-grid">
        <div className="section-head">
          <h2 id="faq-heading">Before you send a request</h2>
          <p>
            Check-in times, policies and more answers are on the{" "}
            <Link href="/guest-information">policies and FAQs</Link> page.
          </p>
        </div>
        <div className="faq-list">
          {FIRST.map(f => (
            <details key={f.question}>
              <summary>{f.question}</summary>
              <p>{f.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
