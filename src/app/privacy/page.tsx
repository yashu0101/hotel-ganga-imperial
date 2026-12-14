import { canonical } from "@/lib/seo";
import Link from "next/link";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import { Container } from "@/components/ui/section";
import { SITE_CONFIG } from "@/lib/config";
import { getSettings } from "@/lib/db";

export const metadata = {
  ...canonical("/privacy"),
  title: "Privacy notice | Hotel Ganga Imperial",
  description:
    "How Hotel Ganga Imperial collects, uses, shares and keeps the details you share in a reservation request.",
};

// Facts are edited under Admin → Settings. Ones left "" are not shown; they appear in the admin launch checklist.
// Static, refreshed every 5 minutes and right after a change.
export const revalidate = 300;

export default async function Privacy() {
  const settings = await getSettings();
  const { legalEntity, retentionMonths, providers } = settings;
  const contactName = settings.privacyContactName,
    lastUpdated = settings.privacyLastUpdated;
  const contactEmail = settings.privacyContactEmail || SITE_CONFIG.contact.email;
  const business = legalEntity || SITE_CONFIG.hotelName;
  return (
    <InteriorShell>
      <PageIntro title="Privacy notice">{lastUpdated && <p>Last updated {lastUpdated}.</p>}</PageIntro>
      {/* Long-form text: one reading column aligned with the page, 48px below the intro like a section after it.
          Kept calm: below the fold each heading and paragraph only fades in as it comes into view (motion.css). */}
      <Container className="pt-12 pb-section">
        <div
          className="max-w-measure [&>*:last-child]:mb-0 [&>h2]:mt-12 [&>h2]:mb-3 [&>h2]:text-xl [&>p]:mb-4 [&>ul]:mb-4 [&>ul]:list-disc [&>ul]:pl-6"
          data-reveal-group="fade"
        >
          <p>
            This notice explains how {business} handles the personal details you share through this website. It applies
            to reservation, celebration and dining requests and to request tracking.
          </p>

          <h2>What we collect</h2>
          <p>
            When you send a request we collect your name and phone number, your email address if you give one, the
            dates, room or event preference, number of rooms and guests, any coupon code and any special requests you
            write. We also record when the request was sent and its status.
          </p>
          <p>
            Please do not include payment card details, identity documents or health information in a request. The
            website does not take payments.
          </p>

          <h2>Why we use it</h2>
          <p>
            We use your details only to review your request, contact you about availability and rates, and manage your
            stay or event if you go ahead. Sending a request is your consent to this use. A request is not a confirmed
            reservation.
          </p>

          <h2>Who receives it</h2>
          <p>
            Hotel staff who handle reservations can see your request. We do not sell your details or use them for
            advertising. The following service providers process them on our behalf:
          </p>
          <ul>
            {providers.map(provider => (
              <li key={provider}>{provider}</li>
            ))}
          </ul>

          <h2>How long we keep it</h2>
          <p>
            {retentionMonths > 0
              ? `We keep reservation requests for ${retentionMonths} months from when they were sent or from the requested dates, whichever is later. They are then deleted automatically.`
              : "We keep reservation requests only as long as we need them to respond, manage your stay or event, and meet our legal obligations."}{" "}
            You can ask us to delete your request sooner using the contact details below.
          </p>

          <h2>Your rights</h2>
          <p>
            Under India&rsquo;s Digital Personal Data Protection Act, 2023 you can ask us for a summary of the personal
            data we hold about you, ask us to correct or delete it, withdraw your consent, and raise a grievance.
            Withdrawing consent stops further use but does not affect what was done before. If you are not satisfied
            with our response, you can complain to the Data Protection Board of India.
          </p>

          <h2>Information stored in your browser</h2>
          <p>
            If you choose a light or dark theme, the website remembers that choice in your browser. Nothing else about
            your visit is stored there, and we do not use advertising or tracking cookies.
          </p>

          <h2>Contact</h2>
          <p>
            For questions or requests about your personal data, contact {contactName ? contactName + " at " : "us at "}
            {contactEmail ? (
              <a href={"mailto:" + contactEmail}>{contactEmail}</a>
            ) : (
              <Link href="/contact">the hotel</Link>
            )}
            . Please include your request reference if you have one.
          </p>
        </div>
      </Container>
    </InteriorShell>
  );
}
