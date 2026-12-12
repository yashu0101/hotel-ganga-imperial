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
 * “Meet our team” (home and Contact pages): one row per person, the photo alternating sides, with Call and
 * (when staff switch it on) WhatsApp buttons. Shows the members it is given, so callers filter the active ones.
 */
export default function Team({ members }: { members: TeamMember[] }) {
  if (!members.length) return null;
  return (
    <section className="team-section" id="team" aria-labelledby="team-heading">
      <div className="wrap">
        <header className="team-head">
          <span className="eyebrow">THE PEOPLE BEHIND YOUR STAY</span>
          <h2 id="team-heading">Meet our team</h2>
          <p>The people who look after Hotel Ganga Imperial. Call or message them directly.</p>
        </header>
        <ul className="team-list">
          {members.map(m => {
            const call = telHref(m.phone);
            const chat = m.whatsapp ? whatsappHref(m.phone, WHATSAPP_GREETING) : "";
            return (
              <li key={m.id} className="team-row">
                <div className="team-photo">
                  {m.image ? (
                    <Image
                      src={m.image}
                      alt={m.name + (m.role ? ", " + m.role : "")}
                      width={560}
                      height={560}
                      sizes="(max-width:900px) 90vw, 400px"
                    />
                  ) : (
                    <span className="team-initials" aria-hidden="true">
                      {initials(m.name)}
                    </span>
                  )}
                </div>
                <div className="team-text">
                  {m.role && <span className="team-role">{m.role}</span>}
                  <h3>{m.name}</h3>
                  {m.bio && <p className="team-bio">{m.bio}</p>}
                  {(call || chat) && (
                    <div className="team-actions" role="group" aria-label={"Connect with " + m.name}>
                      {call && (
                        <a className="team-btn team-btn-call" href={call}>
                          <Icon name="phone" position="start" />
                          Call {m.phone}
                        </a>
                      )}
                      {chat && (
                        <a className="team-btn team-btn-chat" href={chat} target="_blank" rel="noreferrer">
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
