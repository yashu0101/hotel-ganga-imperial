import Image from "next/image";
import Icon, { NewTabNote } from "@/components/Icon";
import { telHref, whatsappHref } from "@/lib/contact";
import type { TeamMember } from "@/lib/types";

/** "Dinesh Ji" → "DJ", shown when a team member has no photo. */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0].toUpperCase())
    .join("");

const WHATSAPP_GREETING = "Hello, I found you on the Hotel Ganga Imperial website.";

/**
 * "Meet our team" (home and Contact pages; Admin → Team): one card per person with Call and, when staff switch it on,
 * WhatsApp. Shows the members it is given, so callers pass the active ones. `band` matches the section before it.
 */
export default function Team({ members, band = false }: { members: TeamMember[]; band?: boolean }) {
  if (!members.length) return null;
  return (
    <section className={"section team" + (band ? " section-band team-after-band" : "")} aria-labelledby="team-heading">
      <div className="wrap">
        <div className="section-head">
          <h2 id="team-heading">Meet our team</h2>
          <p>The people who look after Hotel Ganga Imperial. Call or message them directly.</p>
        </div>
        <ul className="team-list">
          {members.map(m => {
            const call = telHref(m.phone);
            const chat = m.whatsapp ? whatsappHref(m.phone, WHATSAPP_GREETING) : "";
            return (
              <li key={m.id} className="team-card">
                <div className="team-photo">
                  {m.image ? (
                    <Image
                      src={m.image}
                      alt={m.name + (m.role ? ", " + m.role : "")}
                      width={320}
                      height={320}
                      sizes="(max-width:600px) 96px, 160px"
                    />
                  ) : (
                    <span className="team-initials" aria-hidden="true">
                      {initials(m.name)}
                    </span>
                  )}
                </div>
                <div className="team-text">
                  <h3>{m.name}</h3>
                  {m.role && <p className="team-role">{m.role}</p>}
                  {m.bio && <p className="team-bio">{m.bio}</p>}
                  {(call || chat) && (
                    <div className="team-actions" role="group" aria-label={"Connect with " + m.name}>
                      {call && (
                        <a className="text-link" href={call}>
                          <Icon name="phone" position="start" />
                          Call <span className="num">{m.phone}</span>
                        </a>
                      )}
                      {chat && (
                        <a className="text-link" href={chat} target="_blank" rel="noreferrer">
                          <Icon name="chat" position="start" />
                          WhatsApp
                          <NewTabNote />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
