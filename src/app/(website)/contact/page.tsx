import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import PageIntro from "@/components/layout/PageIntro";
import Team from "@/components/home/Team";
import Founder from "@/components/home/Founder";
import { Distances } from "@/components/home/Location";
import Icon, { NewTabNote } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container, Section } from "@/components/ui/section";
import { ROOM_REQUEST } from "@/lib/navigation";
import { PHONE_PURPOSES, SITE_CONFIG } from "@/lib/config";
import { getTeamMembers } from "@/lib/db";
import { phoneNote, telHref, whatsappHref } from "@/lib/contact";

export const metadata = {
  ...canonical("/contact"),
  title: "Contact and directions | Hotel Ganga Imperial",
  description:
    "Call, WhatsApp or email Hotel Ganga Imperial, Sarnath, Varanasi: our team's numbers, the address and road distances to Dhamek Stupa, the ghats and the airport.",
};

// The team is edited under Admin → Team: static, refreshed every 5 minutes and right after a change.
export const revalidate = 300;

// One contact line: the link, then what it is for (beside it from 601px, under it on phones, and under it too when the
// box is too narrow for both, as at 901–1000px). The number never breaks inside. On hover or keyboard focus a champagne
// hairline draws along its rule (.m-rule).
const lineClass =
  "relative m-rule flex flex-col items-start gap-0 border-b py-2 max-sm:pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4";
const lineLinkClass = "inline-flex min-h-11 items-center gap-2 text-base font-semibold";
const lineNoteClass = "text-xs text-muted-foreground sm:text-right";

/**
 * Contact and directions. The people come first (decided 17 December 2026): the founder, then the team
 * with their direct numbers, then the front desk's numbers, email and address beside the road distances. The intro
 * links down to those boxes, which on phones are several screens below it.
 *
 * Only configured details are shown. Missing ones are listed in the admin launch checklist.
 */
export default async function Contact() {
  const team = (await getTeamMembers()).filter(m => m.active);
  const c = SITE_CONFIG.contact;
  const whatsapp = whatsappHref(c.whatsapp, "Hello, I have a question for Hotel Ganga Imperial.");
  const phones = [...new Set([c.phone, c.phone2, c.phone3])].filter(phone => telHref(phone));
  return (
    <InteriorShell>
      <PageIntro title="Contact and directions">
        <p>
          Call any of our team directly, or reach our front desk by phone, WhatsApp or email. You can also send a
          request with your dates and we will reply.
        </p>
        {/* Close under the lede, which it belongs to. The arrow dips on hover and keyboard focus. */}
        <Button asChild variant="link" className="group/jump mt-0">
          <a href="#contact-details">
            <ArrowDown
              aria-hidden="true"
              className="transition-[translate] duration-300 ease-(--m-ease) motion-safe:group-hover/jump:translate-y-0.5 motion-safe:group-focus-visible/jump:translate-y-0.5"
            />
            Phone numbers and directions
          </a>
        </Button>
      </PageIntro>

      <Founder />
      <Team
        members={team}
        lede="You are welcome to call any of us directly. For reservations and questions about your stay, please start with our front desk."
      />

      {/* The front desk's lines and the way here, on the band after the team. Each box is a region named by its
          heading. Left: numbers, email and the address with directions; right: the road distances, so the two come
          out about the same height.
          Motion (motion.css): the boxes lift on hover; their contents rise in as they come into view (the distances
          are Location's own). */}
      <Section band id="contact-details">
        <Container className="grid items-stretch gap-6 sm:gap-8 md:grid-cols-2">
          <Card className="m-lift gap-6 p-6 sm:p-8" role="region" aria-labelledby="contact-call-heading">
            <h2 id="contact-call-heading" className="text-xl" data-reveal="up">
              Call, write or visit us
            </h2>
            {(phones.length > 0 || c.email) && (
              <div>
                <p className="mb-2 font-label text-sm font-semibold text-muted-foreground" data-reveal="up">
                  Reservations and front desk
                </p>
                {/* `contact-lines` is a hook for the e2e tests. */}
                <ul className="contact-lines list-none border-t" data-reveal-group="up">
                  {phones.map(phone => (
                    <li key={phone} className={lineClass}>
                      <a className={lineLinkClass} href={telHref(phone)}>
                        <Icon name="phone" />
                        <span className="num whitespace-nowrap">{phone}</span>
                      </a>
                      <span className={lineNoteClass}>
                        {phoneNote(phone, whatsapp ? c.whatsapp : "", PHONE_PURPOSES)}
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
              </div>
            )}
            {c.address && (
              // The pin lines up with the phone and mail icons above. 40ch: the address wraps like a written address.
              <div className="flex items-start gap-2" data-reveal="up">
                <Icon name="pin" className="mt-[0.3em] shrink-0" />
                <div>
                  <address className="max-w-[40ch]">{c.address}</address>
                  {c.mapEmbedUrl && (
                    <Button asChild variant="link">
                      <a href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                        Get directions
                        <NewTabNote />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            )}
            {/* At the foot of the box, level with the end of the distances beside it. */}
            <div
              className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:flex-col max-sm:items-stretch"
              data-reveal="up"
            >
              {/* Outline, like every card action: the footer's invitation just below is this view's filled button. */}
              <Button asChild variant="outline" className="max-sm:w-full">
                <Link href={ROOM_REQUEST.href}>{ROOM_REQUEST.label}</Link>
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

          <Card className="m-lift gap-6 p-6 sm:p-8" role="region" aria-labelledby="contact-here-heading">
            <h2 id="contact-here-heading" className="text-xl" data-reveal="up">
              Getting here
            </h2>
            <Distances />
          </Card>
        </Container>
      </Section>
    </InteriorShell>
  );
}
