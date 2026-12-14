import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import type { Offer } from "@/lib/types";
import { cn } from "@/lib/utils";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** The offer's conditions in words, e.g. ["Arrive at least 30 days after booking", "Stay at least 2 nights"]. */
export function offerConditions(o: Pick<Offer, "minAdvanceDays" | "minNights">) {
  return [
    o.minAdvanceDays ? `Arrive at least ${o.minAdvanceDays} days after booking` : "",
    o.minNights ? `Stay at least ${o.minNights} nights` : "",
  ].filter(Boolean);
}

/** Offers that are switched on and valid today in hotel time. */
export function currentOffers(offers: Offer[]) {
  const now = today();
  return offers.filter(o => o.active && (!o.validFrom || o.validFrom <= now) && (!o.validTo || o.validTo >= now));
}

function validity(o: Offer) {
  if (o.validFrom && o.validTo) return `Valid ${formatDate(o.validFrom)} to ${formatDate(o.validTo)}`;
  if (o.validFrom) return `From ${formatDate(o.validFrom)}`;
  if (o.validTo) return `Until ${formatDate(o.validTo)}`;
  return "";
}

/**
 * Home page, second section, only while an offer is current. Each card states its validity and conditions; the
 * hotel checks them and applies the offer when it confirms the rate, so nothing here promises the discount.
 *
 * Cards are a third of the page wide from 1101px (half from 601px), so one offer never stretches across the page,
 * and no card is left alone on the last row: four offers make two rows of two, and an odd last card spans both
 * columns at 601–1100px.
 */
export default function Offers({ offers }: { offers: Offer[] }) {
  const visible = currentOffers(offers);
  if (visible.length === 0) return null;
  const n = visible.length;
  const spanLast = n > 1 && n % 2 === 1;
  return (
    <Section
      id="offers"
      aria-labelledby="offers-heading"
      // Location follows on the same background, so this section leaves the space between them to it. In the dark
      // theme the page is the hero's night colour: a rule keeps the two apart, and each side keeps its padding.
      className="pb-0 theme-dark:border-t theme-dark:border-line theme-dark:pb-section"
    >
      <Container>
        <SectionHeader>
          <h2 id="offers-heading">Current offers</h2>
          <p>The hotel checks each offer&apos;s dates and conditions and applies it when it confirms your rate.</p>
        </SectionHeader>
        {/* Cards drift up in reading order. Hover or keyboard focus lifts a card, warms its borders to brass (the
            saffron top edge stays: offer-card, motion.css section 6) and draws a brass line along its foot. */}
        <ul data-reveal-group="up" className={cn("grid list-none gap-6 sm:grid-cols-2", n !== 4 && "lg:grid-cols-3")}>
          {visible.map((o, i) => {
            const conditions = [validity(o), ...offerConditions(o)].filter(Boolean);
            return (
              <li key={o.id} className={cn("group flex", spanLast && i === n - 1 && "sm:max-lg:col-span-2")}>
                <Card className="offer-card m-lift m-rule relative flex-1 gap-4 border-t-2 border-t-primary">
                  <CardHeader>
                    <p className="m-0 font-heading text-2xl leading-none text-brand">{o.discount}</p>
                    <h3 className="text-lg">{o.title}</h3>
                  </CardHeader>
                  <CardContent className="grid gap-3">
                    <p className="m-0">{o.description}</p>
                    {conditions.length > 0 && (
                      <ul className="flex list-none flex-wrap gap-2">
                        {conditions.map(c => (
                          <Badge asChild variant="fact" key={c} className="whitespace-normal text-muted-foreground">
                            <li>{c}</li>
                          </Badge>
                        ))}
                      </ul>
                    )}
                    {o.code && (
                      <p className="m-0">
                        Code <strong className="num">{o.code}</strong>
                      </p>
                    )}
                  </CardContent>
                  <CardFooter className="mt-auto">
                    <Button asChild variant="outline">
                      <a
                        href={
                          "/book?offer=" +
                          encodeURIComponent(o.title) +
                          (o.code ? "&code=" + encodeURIComponent(o.code) : "")
                        }
                      >
                        Request this offer<span className="sr-only">: {o.title}</span>
                      </a>
                    </Button>
                  </CardFooter>
                </Card>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}
