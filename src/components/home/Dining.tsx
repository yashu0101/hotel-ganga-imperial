import Link from "next/link";
import { DINING_REQUEST } from "@/components/booking/BookingWays";
import RestaurantPlaceholder from "@/components/home/RestaurantPlaceholder";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { BAR_NAME, BAR_PATH, DINING_TITLE } from "@/lib/config";

/**
 * The restaurant's full name as a heading, with "Multi-Cuisine" kept on one line: a heading never breaks at the
 * hyphen ("Triveni Multi-" / "Cuisine Restaurant").
 */
export function DiningTitle() {
  return DINING_TITLE.split(/(\S+-\S+)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/** Opening hours from Admin → Settings as [label, value]; empty ones are left out. */
export function openingHours(hours: { restaurant: string }) {
  return ([["Opening hours", hours.restaurant]] as const).filter(([, value]) => value.trim());
}

/**
 * Home page: the restaurant and Re-Treat Bar, with their hours. The menu is on /dining, the bar's page on
 * /dining/bar. With only the restaurant's hours set, they keep the label "Opening hours".
 */
export default function Dining({ hours }: { hours: { restaurant: string; bar: string } }) {
  const opening = hours.bar.trim()
    ? (
        [
          ["Restaurant", hours.restaurant],
          [BAR_NAME, hours.bar],
        ] as const
      ).filter(([, value]) => value.trim())
    : openingHours(hours);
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
            <h2 id="dining-heading">
              <DiningTitle />
            </h2>
            <p>
              Breakfast, lunch and dinner, prepared by our own chefs, and a drink at{" "}
              <Link href={BAR_PATH}>{BAR_NAME}</Link>. Request a table, or ask us about a meal for a group.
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
        {/* No photo of the restaurant yet: a placeholder, unveiled from the waterline up as it scrolls in. */}
        <div data-reveal="unveil" className="w-full max-w-95 md:justify-self-end">
          <RestaurantPlaceholder />
        </div>
      </Container>
    </Section>
  );
}
