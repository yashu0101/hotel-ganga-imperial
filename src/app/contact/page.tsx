import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import Team from "@/components/Team";
import { Distances } from "@/components/Location";
import Icon, { NewTabNote } from "@/components/Icon";
import { ROOM_REQUEST } from "@/lib/navigation";
import { SITE_CONFIG } from "@/lib/config";
import { getTeamMembers } from "@/lib/db";
import { sameNumber, telHref, whatsappHref } from "@/lib/contact";

export const metadata = {
  ...canonical("/contact"),
  title: "Contact and directions | Hotel Ganga Imperial, Sarnath, Varanasi",
  description:
    "Phone, WhatsApp, email and directions for Hotel Ganga Imperial in Ledhupur, Sarnath, Varanasi, with approximate distances to Sarnath, the ghats, the station and the airport.",
};

// The team is edited under Admin → Team: static, refreshed every 5 minutes and right after a change.
export const revalidate = 300;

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

      <section className="section contact" aria-label="Contact details and directions">
        <div className="wrap contact-grid">
          <div className="contact-card">
            <h2>Reach the hotel</h2>
            {phones.length > 0 && (
              <ul className="contact-lines">
                {phones.map(phone => (
                  <li key={phone}>
                    <a href={telHref(phone)}>
                      <Icon name="phone" position="start" />
                      <span className="num">{phone}</span>
                    </a>
                    <span className="contact-line-note">
                      {whatsapp && sameNumber(phone, c.whatsapp) ? "Calls and WhatsApp" : "Calls"}
                    </span>
                  </li>
                ))}
                {c.email && (
                  <li>
                    <a href={"mailto:" + c.email}>
                      <Icon name="mail" position="start" />
                      {c.email}
                    </a>
                    <span className="contact-line-note">Email</span>
                  </li>
                )}
              </ul>
            )}
            <div className="actions">
              <Link className="btn btn-solid" href={ROOM_REQUEST.href} data-reserve-cta>
                {ROOM_REQUEST.label}
              </Link>
              {whatsapp && (
                <a className="btn btn-line" href={whatsapp} target="_blank" rel="noreferrer">
                  <Icon name="chat" position="start" />
                  WhatsApp
                  <NewTabNote />
                </a>
              )}
            </div>
          </div>

          <div className="contact-card">
            <h2>Find the hotel</h2>
            {c.address && <address className="location-address">{c.address}</address>}
            {c.mapEmbedUrl && (
              <a className="btn btn-line" href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                <Icon name="pin" position="start" />
                Get directions
                <NewTabNote />
              </a>
            )}
            <Distances />
          </div>
        </div>
      </section>
      <Team members={team} />
    </InteriorShell>
  );
}
