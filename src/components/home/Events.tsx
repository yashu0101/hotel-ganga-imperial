import Image from "next/image";
import Link from "next/link";
import Icon, { NewTabNote } from "@/components/ui/icon";
import { BANQUET_REQUEST } from "@/components/booking/BookingWays";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { PHOTOS, SITE_CONFIG } from "@/lib/config";
import { whatsappHref } from "@/lib/contact";
import { hallFacts } from "@/lib/hotel-content";
import type { Hall } from "@/lib/types";

const photo = PHOTOS.banquet;

/**
 * Home page: the banquet halls as staff list them (Admin → Halls), and the way to ask about an event. Halls are a
 * text list: they share one small sample photo, shown once beside it rather than repeated and enlarged.
 */
export default function Events({ halls }: { halls: Hall[] }) {
  const whatsapp = whatsappHref(
    SITE_CONFIG.contact.whatsapp,
    "Hello, I'd like to ask about a wedding or event at Hotel Ganga Imperial.",
  );
  return (
    <Section
      night
      id="events"
      aria-labelledby="events-heading"
      // In the dark theme the page is the night colour too: a rule keeps this panel apart from Facilities.
      // m-open: the panel widens to the full page as it scrolls in (motion.css block 12).
      className="m-open theme-dark:border-t theme-dark:border-night-line"
    >
      <Container className="grid items-center gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-12">
        <div>
          <SectionHeader className="mb-8">
            <h2 id="events-heading">Weddings, receptions and family functions</h2>
            <p>
              {halls.length > 1 ? "Our banquet halls come" : "Our banquet hall comes"} with in-house catering, and your
              guests can stay in rooms in the same building. Share your date and guest count, and we will check
              availability and reply with a quote.
            </p>
          </SectionHeader>
          {halls.length > 0 && (
            // The halls glide in from the left one by one; on hover or keyboard focus a gold hairline draws under the
            // row and an underline sweeps under the hall's name (the row is the group, so focus on its link counts).
            <ul data-reveal-group="left" className="mb-8 list-none border-t">
              {halls.map(hall => {
                const facts = hallFacts(hall).map(([, value]) => value);
                return (
                  <li key={hall.id} className="group">
                    <Link
                      href={"/banquet/halls/" + hall.slug}
                      className="m-rule relative flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b py-4 text-foreground no-underline"
                    >
                      <span className="m-sweep font-heading text-xl leading-[1.2]">{hall.name}</span>
                      {facts.length > 0 && <span className="text-sm text-muted-foreground">{facts.join(" · ")}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <div data-reveal="up" className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button asChild>
              <Link href={BANQUET_REQUEST.href} data-reserve-cta>
                {BANQUET_REQUEST.label}
              </Link>
            </Button>
            {whatsapp && (
              <Button asChild variant="outline">
                <a href={whatsapp} target="_blank" rel="noreferrer">
                  <Icon name="chat" />
                  Ask on WhatsApp
                  <NewTabNote />
                </a>
              </Button>
            )}
            <Button asChild variant="link">
              <Link href="/banquet">Halls and packages</Link>
            </Button>
          </div>
        </div>
        {/* Unveiled from the waterline up as it scrolls in; a slow zoom on hover (the frame clips it). */}
        <figure
          data-reveal="unveil"
          className="group relative m-0 w-full max-w-95 overflow-hidden bg-band md:justify-self-end"
        >
          <Image
            src={photo.src}
            alt={photo.caption}
            width={380}
            height={285}
            sizes="(max-width:600px) 100vw, 380px"
            className="m-zoom h-auto w-full"
          />
          {photo.sample && (
            <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
              Representative photo
            </Badge>
          )}
        </figure>
      </Container>
    </Section>
  );
}
