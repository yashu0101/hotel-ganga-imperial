import Image from "next/image";
import Icon, { NewTabNote } from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { telHref, whatsappHref } from "@/lib/contact";
import type { TeamMember } from "@/lib/types";
import { cn } from "@/lib/utils";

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
 * WhatsApp. Shows the members it is given, so callers pass the active ones. `band` matches the section before it
 * (and drops the top padding, which that section already gives); `className` is merged into the section, e.g.
 * "pt-0" after another section on the same background.
 *
 * One person per row (photo beside the text) up to 1100px; three across from 1101px, photo above the text, with the
 * Call/WhatsApp links at the foot of each card so they line up across the row.
 */
export default function Team({
  members,
  band = false,
  className,
}: {
  members: TeamMember[];
  band?: boolean;
  className?: string;
}) {
  if (!members.length) return null;
  return (
    <Section band={band} aria-labelledby="team-heading" className={cn(band && "pt-0", className)}>
      <Container>
        <SectionHeader>
          <h2 id="team-heading">Meet our team</h2>
          <p>The people who look after Hotel Ganga Imperial. Call or message them directly.</p>
        </SectionHeader>
        <ul className="grid max-w-180 list-none gap-8 lg:max-w-none lg:grid-cols-3">
          {members.map(m => {
            const call = telHref(m.phone);
            const chat = m.whatsapp ? whatsappHref(m.phone, WHATSAPP_GREETING) : "";
            return (
              <li
                key={m.id}
                className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-4 sm:grid-cols-[120px_minmax(0,1fr)] lg:flex lg:flex-col lg:items-stretch"
              >
                <div className="aspect-square overflow-hidden border bg-card lg:size-30">
                  {m.image ? (
                    <Image
                      src={m.image}
                      alt={m.name + (m.role ? ", " + m.role : "")}
                      width={320}
                      height={320}
                      sizes="(max-width:600px) 96px, 120px"
                      className="size-full object-cover"
                    />
                  ) : (
                    <span
                      className="grid size-full place-items-center font-heading text-2xl text-brand"
                      aria-hidden="true"
                    >
                      {initials(m.name)}
                    </span>
                  )}
                </div>
                <div className="flex min-w-0 flex-col lg:flex-1">
                  <h3 className="text-lg">{m.name}</h3>
                  {m.role && <p className="mt-1 mb-2 text-xs font-bold text-muted-foreground">{m.role}</p>}
                  {m.bio && <p className="mb-2 text-sm">{m.bio}</p>}
                  {(call || chat) && (
                    <div className="mt-auto flex flex-wrap gap-x-4" role="group" aria-label={"Connect with " + m.name}>
                      {call && (
                        <Button asChild variant="link">
                          <a href={call}>
                            <Icon name="phone" />
                            {/* One span, so "Call" and the number are underlined as one link. */}
                            <span>
                              Call <span className="num">{m.phone}</span>
                            </span>
                          </a>
                        </Button>
                      )}
                      {chat && (
                        <Button asChild variant="link">
                          <a href={chat} target="_blank" rel="noreferrer">
                            <Icon name="chat" />
                            WhatsApp
                            <NewTabNote />
                          </a>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}
