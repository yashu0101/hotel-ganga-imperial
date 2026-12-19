import Link from "next/link";
import { canonical } from "@/lib/seo";
import { cn } from "@/lib/utils";
import InteriorShell from "@/components/layout/InteriorShell";
import PageIntro from "@/components/layout/PageIntro";
import RestaurantPlaceholder from "@/components/home/RestaurantPlaceholder";
import BookingWays, { DINING_REQUEST } from "@/components/booking/BookingWays";
import { DiningTitle, openingHours } from "@/components/home/Dining";
import { Section, Container, SectionHeader } from "@/components/ui/section";
import { Card, CardAction, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDiningOptions, getSettings } from "@/lib/db";
import { DINING_TITLE, RESTAURANT_FULL_NAME, RESTAURANT_NAME } from "@/lib/config";
import type { DiningOption } from "@/lib/types";

// Menu options (Admin → Dining) and opening hours (Admin → Settings): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/dining"),
  title: `${DINING_TITLE} | Hotel Ganga Imperial`,
  description: `${RESTAURANT_FULL_NAME} at Hotel Ganga Imperial, Sarnath, Varanasi: breakfast, lunch and dinner by our own chefs, and catering for weddings and events.`,
};

const CATEGORY_NAMES: Record<DiningOption["category"], string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  "room-service": "Room service",
  "event-catering": "Event catering",
};

/**
 * Menu columns from 1101px up, chosen so the last row never holds a single card (5 → 3 + 2, 4 → 4, 7 → 4 + 3).
 * Between 601 and 1100 there are two columns and an odd last card spans both.
 */
function menuColumns(count: number) {
  if (count % 3 !== 1) return "lg:grid-cols-3";
  if (count % 4 !== 1) return "lg:grid-cols-4";
  return "lg:grid-cols-2";
}

export default async function Page() {
  const [options, settings] = await Promise.all([getDiningOptions(), getSettings()]);
  const menu = options.filter(o => o.active);
  const hours = openingHours({ restaurant: settings.restaurantHours });
  return (
    <InteriorShell
      reserve={DINING_REQUEST}
      whatsappText={`Hello, I'd like to request a table at ${RESTAURANT_NAME}.`}
      footerInvite={false}
    >
      <PageIntro
        title={DINING_TITLE}
        heading={<DiningTitle />}
        aside={
          // Until the hotel sends a photo of the restaurant: 380px at most, beside the heading from 601px (240px on
          // tablets), above it on phones.
          <RestaurantPlaceholder className="max-w-95 overflow-hidden rounded-sm sm:w-60 md:w-95" />
        }
      >
        <p>Breakfast, lunch and dinner at Triveni, freshly prepared by our own chefs.</p>
        {hours.length > 0 && (
          <dl className="mb-8 flex flex-wrap gap-x-12 gap-y-4 text-base">
            {hours.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs">{label}</dt>
                <dd className="num text-lg">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-base">
          <Button asChild>
            <Link href={DINING_REQUEST.href} data-reserve-cta>
              {DINING_REQUEST.label}
            </Link>
          </Button>
          <Button asChild variant="link">
            <a href="#book">Prefer to call or WhatsApp?</a>
          </Button>
        </div>
      </PageIntro>

      {menu.length > 0 && (
        <Section aria-labelledby="menu-heading">
          <Container>
            <SectionHeader>
              <h2 id="menu-heading">Menu and prices</h2>
              <p>Indicative prices, before GST. We confirm the final price when we reply to your request.</p>
            </SectionHeader>
            {/* Each card is a three-row subgrid (heading, description, price), so a row of cards lines up its
                titles, descriptions and prices whatever their lengths. Motion: the cards rise in turn; they are not
                links, so hover only draws a brass hairline along a card's foot rather than lifting it. */}
            <ul
              className={cn(
                "grid list-none gap-6 sm:grid-cols-2 sm:max-lg:[&>li:last-child:nth-child(odd)]:col-span-2",
                menuColumns(menu.length),
              )}
              data-reveal-group="up"
            >
              {menu.map(o => (
                <li key={o.id} className="row-span-3 grid grid-rows-subgrid">
                  <Card className="m-rule relative row-span-3 grid grid-rows-subgrid gap-2">
                    <CardHeader>
                      {/* At least the badge's height, so titles line up whether or not a card has the badge. */}
                      <p className="m-0 flex min-h-6 items-center font-label text-xs font-semibold text-muted-foreground">
                        {CATEGORY_NAMES[o.category] ?? o.category}
                      </p>
                      {o.sample && (
                        <CardAction className="row-span-1 self-center">
                          <Badge variant="sample">Example price</Badge>
                        </CardAction>
                      )}
                      <h3 className="col-span-full">{o.name}</h3>
                    </CardHeader>
                    {o.description && (
                      <CardContent className="row-start-2">
                        <p className="m-0 text-sm text-muted-foreground">{o.description}</p>
                      </CardContent>
                    )}
                    <CardFooter className="row-start-3 pt-1 text-lg">
                      <span className="num">{o.price}</span>
                    </CardFooter>
                  </Card>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      )}

      <BookingWays
        heading="Request a table"
        lead="Choose whichever way suits you. We check the date and reply. Nothing is reserved until we confirm, and nothing is paid online."
        ready={[
          "The date, and the time you'd like",
          "The number of guests (up to 20 online; please call for larger groups)",
          "Any occasion or dietary needs",
        ]}
        request={{
          ...DINING_REQUEST,
          text: "Share your date, the number of guests and the time you'd like. We reply by phone, WhatsApp or email.",
        }}
        whatsappText={`Hello, I'd like to request a table at ${RESTAURANT_NAME}, Hotel Ganga Imperial.`}
      />
    </InteriorShell>
  );
}
