import Image from "next/image";
import Link from "next/link";
import { DINING_REQUEST } from "@/components/BookingWays";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { BAR_NAME, DINING_TITLE, PHOTOS, RESTAURANT_NAME } from "@/lib/config";

const photo = PHOTOS.lounge;

/** Opening hours from Admin → Settings as [label, value]; empty ones are left out. */
export function openingHours(hours: { restaurant: string; bar: string }) {
  return (
    [
      [RESTAURANT_NAME + " restaurant", hours.restaurant],
      [BAR_NAME, hours.bar],
    ] as const
  ).filter(([, value]) => value.trim());
}

/** Home page: the restaurant and bar, with their hours. The menu lives on /dining. */
export default function Dining({ hours }: { hours: { restaurant: string; bar: string } }) {
  const opening = openingHours(hours);
  return (
    <Section
      id="dining"
      aria-labelledby="dining-heading"
      // In the dark theme this section and the Events panel above share one colour: a rule keeps them apart.
      className="theme-dark:border-t theme-dark:border-line"
    >
      <Container className="grid items-center gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-12">
        <div>
          <SectionHeader className="mb-8">
            <h2 id="dining-heading">{DINING_TITLE}</h2>
            <p>
              Our multi-cuisine restaurant serves everything from breakfast to dinner, prepared by the hotel&apos;s own
              chefs. Book a table, or ask about a group meal.
            </p>
          </SectionHeader>
          {opening.length > 0 && (
            // The opening hours drift up one after the other.
            <dl data-reveal-group="up" className="mb-8 flex flex-wrap gap-x-12 gap-y-4">
              {opening.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="num text-lg">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div data-reveal="up" className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button asChild variant="outline">
              <Link href={DINING_REQUEST.href}>{DINING_REQUEST.label}</Link>
            </Button>
            <Button asChild variant="link">
              <Link href="/dining">See the menu</Link>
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
            height={290}
            sizes="(max-width:900px) 100vw, 380px"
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
