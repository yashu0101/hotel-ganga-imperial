import { canonical } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import InteriorShell from "@/components/InteriorShell";
import { SITE_CONFIG } from "@/lib/config";
import { getTeamMembers } from "@/lib/db";
import { telHref, whatsappHref } from "@/lib/contact";
import Icon, { NewTabNote } from "@/components/Icon";
export const metadata = {
  ...canonical("/contact"),
  title: "Contact & location | Hotel Ganga Imperial",
  description:
    "Get in touch with Hotel Ganga Imperial to plan a stay, a meal or a celebration, and find directions to the hotel.",
};
// Approximate road distances from the hotel in Ledhupur, Sarnath (25.3608° N, 83.0426° E), nearest first: the
// straight-line distance × ~1.3, the ratio of the 8.7 km road distance to Varanasi Junction (November 2026).
const landmarks = [
  { name: "Sarnath", distance: "~4 km" },
  { name: "Kashi Vishwanath Temple", distance: "~8 km" },
  { name: "Varanasi Junction (railway station)", distance: "~9 km" },
  { name: "Dashashwamedh Ghat", distance: "~9 km" },
  { name: "Banaras Hindu University", distance: "~13 km" },
  { name: "Lal Bahadur Shastri Airport", distance: "~26 km" },
];

// The team is edited under Admin → Team: static, refreshed every 5 minutes and right after a change.
export const revalidate = 300;

/** "Dinesh Ji" → "DJ", shown when a team member has no photo. */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0].toUpperCase())
    .join("");

// Only configured details are shown. Missing ones are listed in the admin launch checklist.
export default async function Contact() {
  const team = (await getTeamMembers()).filter(m => m.active);
  const c = SITE_CONFIG.contact;
  const tel = telHref(c.phone),
    whatsapp = whatsappHref(c.whatsapp);
  const details = [
    ["Phone", [...new Set([c.phone, c.phone2, c.phone3].filter(Boolean))].join(" · ")],
    ["Email", c.email],
    ["Address", c.address],
  ].filter(([, value]) => value);
  return (
    <InteriorShell>
      <div className="wrap guide-page">
        <span className="eyebrow">LET US HELP YOU PLAN</span>
        <h1>Your next stay starts here.</h1>
        <p className="page-lead">
          For room requests, dining or celebrations, share your plans through the reservation form.
        </p>
        <div className="contact-grid">
          <div className="contact-card">
            <h2>Get in touch</h2>
            {details.length > 0 ? (
              <dl className="policy-list">
                {details.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="page-lead">
                Send a reservation request with your dates. The hotel will reply by phone or email to confirm the
                details.
              </p>
            )}
            {(tel || c.email || whatsapp) && (
              <div className="guide-actions">
                {tel && (
                  <a href={tel}>
                    <Icon name="phone" position="start" />
                    Call the hotel
                  </a>
                )}
                {c.email && (
                  <a href={"mailto:" + c.email}>
                    <Icon name="mail" position="start" />
                    Email the hotel
                  </a>
                )}
                {whatsapp && (
                  <a href={whatsapp} target="_blank" rel="noreferrer">
                    <Icon name="chat" position="start" />
                    WhatsApp
                    <NewTabNote />
                  </a>
                )}
              </div>
            )}
            <Link className="btn btn-solid" href="/book" data-reserve-cta>
              Request a reservation <Icon name="arrow-right" position="end" />
            </Link>
          </div>
          <div className="location-card">
            <Icon name="pin" className="location-mark" />
            <h2>Find your way here</h2>
            {c.mapEmbedUrl ? (
              <a className="btn btn-solid" href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                Open hotel directions <Icon name="external" position="end" />
                <NewTabNote />
              </a>
            ) : (
              <p>Ask for directions in your request and the hotel will include them in its reply.</p>
            )}
            <h3>Nearby landmarks</h3>
            <dl className="policy-list">
              {landmarks.map(l => (
                <div key={l.name}>
                  <dt>{l.name}</dt>
                  <dd>{l.distance}</dd>
                </div>
              ))}
            </dl>
            <p className="small-note">
              Need an airport or railway transfer, or parking? Mention it in your request’s special requests.
            </p>
          </div>
        </div>
        {team.length > 0 && (
          <section className="team-section" aria-labelledby="team-heading">
            <span className="eyebrow">THE PEOPLE BEHIND YOUR STAY</span>
            <h2 id="team-heading">Meet our team</h2>
            <ul className="team-grid">
              {team.map(m => {
                const call = telHref(m.phone);
                return (
                  <li key={m.id} className="team-card">
                    {m.image ? (
                      <Image
                        src={m.image}
                        alt={m.name + (m.role ? ", " + m.role : "")}
                        width={400}
                        height={400}
                        sizes="(max-width:600px) 100vw, (max-width:1100px) 50vw, 280px"
                      />
                    ) : (
                      <span className="team-initials" aria-hidden="true">
                        {initials(m.name)}
                      </span>
                    )}
                    <div className="team-body">
                      <h3>{m.name}</h3>
                      {m.role && <p>{m.role}</p>}
                      {call && (
                        <a href={call}>
                          <Icon name="phone" position="start" />
                          {m.phone}
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </InteriorShell>
  );
}
