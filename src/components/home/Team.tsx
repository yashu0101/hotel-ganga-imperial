import Image from "next/image";
import { ChevronDown } from "lucide-react";
import Icon, { NewTabNote } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { telHref, whatsappHref } from "@/lib/contact";
import type { TeamMember } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "Dinesh Singh Rathore" → "DR" (first and last name), shown when a team member has no photo. */
const initials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? [words[0], words[words.length - 1]] : words).map(word => word[0].toUpperCase()).join("");
};

const WHATSAPP_GREETING = "Hello, I have a question for Hotel Ganga Imperial.";

/** Staff separate a bio's paragraphs with a blank line. */
const paragraphs = (bio: string | undefined) =>
  (bio ?? "")
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean);

/**
 * "Meet our team" (home and Contact pages; Admin → Team): one portrait per person with Call and, when staff switch it
 * on, WhatsApp. Shows the members it is given, so callers pass the active ones. `band` puts it on the band colour;
 * `className` is merged into the section, e.g. "pt-0" after another section on the same background.
 *
 * Every photo sits in the same arched frame ("jharokha", the window arch of Varanasi's old houses): a thin mat with a
 * champagne line around the photo's edge, never over the photo (a head near the top of a tight crop would be crossed by
 * it), at one size per screen width, answering the founder's gilt-framed portrait above it. Up to 1100px each person
 * is a row (portrait beside the text); from 1101px they stand side by side, portrait above the text, with the
 * Call/WhatsApp links at the foot so they line up across the row. A bio of several paragraphs shows the first and folds
 * the rest under "More about <first name>" (native <details>: no script, and the text stays in the page), so a long
 * story doesn't stretch one column far past the others.
 *
 * Motion (motion.css, block 8): the people drift up in reading order, each arch opening from its sill up as they come
 * and its champagne line settling into place after. Hover or keyboard focus anywhere on a person zooms the photo slowly
 * inside the arch and brightens the champagne line; Call and WhatsApp tip their icons; "More about" opens smoothly.
 */
export default function Team({
  members,
  band = false,
  lede = "The people who look after you at Hotel Ganga Imperial. You are welcome to contact them directly.",
  className,
}: {
  members: TeamMember[];
  band?: boolean;
  /** The line under the heading; the Contact page words it as who to call. */
  lede?: React.ReactNode;
  className?: string;
}) {
  if (!members.length) return null;
  return (
    <Section band={band} aria-labelledby="team-heading" className={className}>
      <Container>
        <SectionHeader>
          <h2 id="team-heading">Meet our team</h2>
          <p>{lede}</p>
        </SectionHeader>
        <ul
          data-reveal-group="up"
          className={cn(
            "grid list-none gap-10 lg:gap-x-10 lg:gap-y-14",
            members.length === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3",
          )}
        >
          {members.map(m => {
            const call = telHref(m.phone);
            const chat = m.whatsapp ? whatsappHref(m.phone, WHATSAPP_GREETING) : "";
            const [lead, ...more] = paragraphs(m.bio);
            return (
              <li
                key={m.id}
                className="team-card group grid max-w-180 grid-cols-[112px_minmax(0,1fr)] items-start gap-5 max-[22.5rem]:grid-cols-1 max-[22.5rem]:gap-4 sm:grid-cols-[168px_minmax(0,1fr)] sm:gap-8 lg:flex lg:max-w-none lg:flex-col lg:items-stretch lg:gap-0"
              >
                <div
                  className={cn(
                    // The arch: the top corners are quarter-ellipses meeting at the crown. Its mat (--mat wide, the card
                    // colour) holds the photo, which has the same arch shape at its own size.
                    // Under 22.5rem (360px) the text goes below the portrait: beside it, it would have 156px.
                    "team-arch relative aspect-square w-full max-[22.5rem]:w-28 bg-card p-(--mat) [--mat:5px] [border-radius:50%_50%_0_0/34%_34%_0_0] sm:[--mat:7px] lg:[--mat:9px]",
                    // Grounded by a soft shadow only at full size: under a small portrait it reads as a smudge.
                    "lg:mb-7 lg:max-w-88 lg:shadow-[0_22px_40px_-26px_rgb(var(--shadow-rgb)/0.55)]",
                    // The champagne line, just outside the photo's edge and following its arch.
                    "after:pointer-events-none after:absolute after:inset-[calc(var(--mat)-1px)] after:border after:border-champagne after:[border-radius:inherit]",
                  )}
                >
                  <div className="size-full overflow-hidden [border-radius:inherit]">
                    {m.image ? (
                      <Image
                        src={m.image}
                        alt={m.name + (m.role ? ", " + m.role : "")}
                        width={704}
                        height={704}
                        sizes="(max-width:600px) 112px, (max-width:1100px) 168px, 352px"
                        className="m-zoom size-full object-cover"
                      />
                    ) : (
                      <span
                        className="m-zoom grid size-full place-items-center pt-[12%] font-heading text-2xl text-brand lg:text-5xl"
                        aria-hidden="true"
                      >
                        {initials(m.name)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex min-w-0 flex-col lg:flex-1">
                  <h3 className="text-xl">{m.name}</h3>
                  {m.role && (
                    <p className="mt-1 mb-3 font-label text-sm font-semibold text-muted-foreground">{m.role}</p>
                  )}
                  {lead && <p className="mb-3 text-sm">{lead}</p>}
                  {more.length > 0 && (
                    <details className="m-details group mb-3">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                        <span className="group-open:hidden">More about {m.name.split(/\s+/)[0]}</span>
                        <span className="hidden group-open:inline">Less about {m.name.split(/\s+/)[0]}</span>
                        <ChevronDown
                          aria-hidden="true"
                          className="size-4 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                        />
                      </summary>
                      <div className="mt-3 grid gap-3 text-sm">
                        {more.map((p, i) => (
                          <p key={i} className="m-0">
                            {p}
                          </p>
                        ))}
                      </div>
                    </details>
                  )}
                  {(call || chat) && (
                    <div className="mt-auto flex flex-wrap gap-x-5" role="group" aria-label={"Connect with " + m.name}>
                      {/* On hover or keyboard focus the phone tips like a lifted receiver and the chat bubble rises. */}
                      {call && (
                        <Button asChild variant="link" className="group/link">
                          <a href={call}>
                            <Icon
                              name="phone"
                              className="transition-[rotate] duration-450 ease-(--m-ease) motion-safe:group-hover/link:-rotate-12 motion-safe:group-focus-visible/link:-rotate-12"
                            />
                            {/* One span, so "Call" and the number are underlined as one link. */}
                            <span>
                              Call <span className="num">{m.phone}</span>
                            </span>
                          </a>
                        </Button>
                      )}
                      {chat && (
                        <Button asChild variant="link" className="group/link">
                          <a href={chat} target="_blank" rel="noreferrer">
                            <Icon
                              name="chat"
                              className="transition-[translate] duration-450 ease-(--m-ease) motion-safe:group-hover/link:-translate-y-0.5 motion-safe:group-focus-visible/link:-translate-y-0.5"
                            />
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
