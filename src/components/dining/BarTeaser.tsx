import HoursCard, { barCard } from "@/components/dining/HoursCard";
import ToTopLink from "@/components/dining/ToTopLink";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { Container, EditorialHeader } from "@/components/ui/section";
import { BAR_NAME, BAR_PATH } from "@/lib/config";

/**
 * Re-Treat Bar on /dining, after the restaurant's menu: a short preview on the linen band that leads to the bar's own
 * page (/dining/bar). The bar's card on the left, the reverse of the openings, which set it on the right; the words and
 * the way in on the right. On phones the words come first.
 *
 * Motion: below the fold, the card is unveiled from its foot and the words drift up in turn as the band scrolls in.
 */
export default function BarTeaser({ hours }: { hours: string }) {
  return (
    <section aria-labelledby="bar-heading" className="bg-band py-section">
      <Container className="grid items-center gap-x-20 gap-y-12 md:grid-cols-[auto_minmax(0,1fr)]">
        <div data-reveal="unveil" className="flex justify-center max-md:order-last max-md:pr-3">
          <HoursCard {...barCard(hours)} />
        </div>
        <div className="min-w-0">
          <EditorialHeader eyebrow="Raise a glass" id="bar-heading" title={BAR_NAME} className="mb-8">
            Our bar at the hotel, for a relaxed drink after a day in Sarnath and Varanasi, or after dinner at Triveni.
          </EditorialHeader>
          <div data-reveal="up">
            <Button asChild variant="outline" className="group max-sm:w-full">
              {/* Opens the bar's page at its top, on its opening. */}
              <ToTopLink href={BAR_PATH}>
                Visit {BAR_NAME}
                <Icon name="arrow-right" className="m-nudge" />
              </ToTopLink>
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}
