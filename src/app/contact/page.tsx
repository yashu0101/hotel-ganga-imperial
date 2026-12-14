import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import Team from "@/components/Team";
import Founder from "@/components/Founder";
import { Distances } from "@/components/Location";
import Icon, { NewTabNote } from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container, Section } from "@/components/ui/section";
import { ROOM_REQUEST } from "@/lib/navigation";
import { SITE_CONFIG } from "@/lib/config";
import { getTeamMembers } from "@/lib/db";
import { sameNumber, telHref, whatsappHref } from "@/lib/contact";

export const metadata = {
  ...canonical("/contact"),
  title: "Contact and directions | Hotel Ganga Imperial, Sarnath",
  description:
    "Phone, WhatsApp, email and directions for Hotel Ganga Imperial, Ledhupur, Sarnath, Varanasi, with approximate road distances to the ghats, station and airport.",
};

// The team is edited under Admin → Team: static, refreshed every 5 minutes and right after a change.
export const revalidate = 300;

// One contact line: the link, then what it is for (beside it from 601px, under it on phones). On hover or keyboard
// focus a brass hairline draws along its rule (.m-rule).
const lineClass =
  "relative m-rule flex flex-col items-start gap-0 border-b py-2 max-sm:pb-3 sm:flex-row sm:items-center sm:justify-between sm:gap-x-4";
const lineLinkClass = "inline-flex min-h-11 items-center gap-2 text-base font-semibold";
const lineNoteClass = "text-xs text-muted-foreground sm:text-right";

// Only configured details are shown. Missing ones are listed in the admin launch checklist.
export default async function Contact() {
  const team = (await getTeamMembers()).filter(m => m.active);
  const c = SITE_CONFIG.contact;
  const whatsapp = whatsappHref(c.whatsapp, "Hello, I found you on the Hotel Ganga Imperial website.");
  const phones = [...new Set([c.phone, c.phone2, c.phone3])].filter(phone => telHref(phone));
  return (
    <InteriorShell>
      <PageIntro title="Contact and directions">
        <p>Call, message or email the front desk, or send a request with your dates and the hotel will reply.</p>
      </PageIntro>

      {/* Motion (motion.css): the cards lift on hover; below the fold their contents rise in as they come into view
          (the distances are Location's own). */}
      <Section aria-label="Contact details and directions">
        <Container className="grid items-stretch gap-6 sm:gap-8 md:grid-cols-2">
          <Card className="m-lift gap-6 p-6 sm:p-8">
            <h2 className="text-xl" data-reveal="up">
              Reach the hotel
            </h2>
            {phones.length > 0 && (
              // `contact-lines` is a hook for the e2e tests.
              <ul className="contact-lines list-none border-t" data-reveal-group="up">
                {phones.map(phone => (
                  <li key={phone} className={lineClass}>
                    <a className={lineLinkClass} href={telHref(phone)}>
                      <Icon name="phone" />
                      <span className="num">{phone}</span>
                    </a>
                    <span className={lineNoteClass}>
                      {whatsapp && sameNumber(phone, c.whatsapp) ? "Calls and WhatsApp" : "Calls"}
                    </span>
                  </li>
                ))}
                {c.email && (
                  <li className={lineClass}>
                    {/* A long address breaks rather than running out of a phone-width card. */}
                    <a className={lineLinkClass + " wrap-anywhere"} href={"mailto:" + c.email}>
                      <Icon name="mail" />
                      {c.email}
                    </a>
                    <span className={lineNoteClass}>Email</span>
                  </li>
                )}
              </ul>
            )}
            {/* At the foot of the card, level with the end of "Find the hotel" beside it. */}
            <div
              className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:flex-col max-sm:items-stretch"
              data-reveal="up"
            >
              <Button asChild className="max-sm:w-full">
                <Link href={ROOM_REQUEST.href} data-reserve-cta>
                  {ROOM_REQUEST.label}
                </Link>
              </Button>
              {whatsapp && (
                <Button asChild variant="outline" className="max-sm:w-full">
                  <a href={whatsapp} target="_blank" rel="noreferrer">
                    <Icon name="chat" />
                    WhatsApp
                    <NewTabNote />
                  </a>
                </Button>
              )}
            </div>
          </Card>

          <Card className="m-lift gap-6 p-6 sm:p-8">
            <h2 className="text-xl" data-reveal="up">
              Find the hotel
            </h2>
            {/* 40ch: the address wraps like a written address, as it does on the home page. */}
            {c.address && (
              <address className="max-w-[40ch] text-muted-foreground" data-reveal="up">
                {c.address}
              </address>
            )}
            {c.mapEmbedUrl && (
              <Button asChild variant="outline" className="self-stretch sm:self-start" data-reveal="up">
                <a href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                  <Icon name="pin" />
                  Get directions
                  <NewTabNote />
                </a>
              </Button>
            )}
            <Distances />
          </Card>
        </Container>
      </Section>
      <Founder />
      <Team members={team} />
    </InteriorShell>
  );
}
