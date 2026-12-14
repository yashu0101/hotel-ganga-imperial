import Image from "next/image";
import Link from "next/link";
import { canonical } from "@/lib/seo";
import { cn } from "@/lib/utils";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import BookingWays, { DINING_REQUEST } from "@/components/BookingWays";
import { openingHours } from "@/components/Dining";
import { Section, Container, SectionHeader } from "@/components/ui/section";
import { Card, CardAction, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDiningOptions, getSettings } from "@/lib/db";
import { BAR_NAME, DINING_TITLE, PHOTOS, RESTAURANT_FULL_NAME, RESTAURANT_NAME } from "@/lib/config";
import type { DiningOption } from "@/lib/types";

// Menu options (Admin → Dining) and opening hours (Admin → Settings): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/dining"),
  title: `${DINING_TITLE} | Hotel Ganga Imperial`,
  description: `${RESTAURANT_FULL_NAME} at Hotel Ganga Imperial in Sarnath, Varanasi: breakfast to dinner from in-house chefs, the ${BAR_NAME} and event catering.`,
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

const photo = PHOTOS.lounge;

export default async function Page() {
  const [options, settings] = await Promise.all([getDiningOptions(), getSettings()]);
  const menu = options.filter(o => o.active);
  const hours = openingHours({ restaurant: settings.restaurantHours, bar: settings.barHours });
  return (
    <InteriorShell
      reserve={DINING_REQUEST}
      whatsappText={`Hello, I'd like to book a table at ${RESTAURANT_NAME}.`}
      footerInvite={false}
    >
      <PageIntro
        title={DINING_TITLE}
        aside={
          // The photo's own size (380px) at most: beside the heading from 601px (240px on tablets), above it on phones.
          <figure className="relative w-full max-w-95 overflow-hidden rounded-sm bg-band sm:w-60 md:w-95 [&_img]:h-auto [&_img]:w-full">
            <Image
              src={photo.src}
              alt={photo.caption}
              width={380}
              height={290}
              sizes="(max-width: 600px) 100vw, (max-width: 900px) 240px, 380px"
              preload
            />
            {photo.sample && (
              <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                Representative photo
              </Badge>
            )}
          </figure>
        }
      >
        <p>
          {RESTAURANT_FULL_NAME} serves everything from breakfast to dinner, prepared by the hotel&apos;s own chefs, and
          the {BAR_NAME} is open in the evening.
        </p>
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

      {/* The navbar's Re-Treat Bar link lands here. Only the name and hours are known: no photo or prices yet. */}
      <Section id="bar" band aria-labelledby="bar-heading">
        <Container>
          <SectionHeader className="mb-8">
            <h2 id="bar-heading">{BAR_NAME}</h2>
            <p>The hotel&apos;s bar, for a drink in the evening.</p>
          </SectionHeader>
          {/* The hours fade in just after the heading and its line, like the bar's lamps coming on. */}
          {settings.barHours.trim() && (
            <dl className="m-0" data-reveal="fade" data-reveal-delay="150">
              <dt className="text-xs text-muted-foreground">Opening hours</dt>
              <dd className="num m-0 text-lg">{settings.barHours}</dd>
            </dl>
          )}
        </Container>
      </Section>

      {menu.length > 0 && (
        <Section aria-labelledby="menu-heading">
          <Container>
            <SectionHeader>
              <h2 id="menu-heading">Menu and prices</h2>
              <p>Indicative prices, before GST. The hotel confirms them when it replies.</p>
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
                      <p className="m-0 flex min-h-6 items-center text-xs font-bold text-muted-foreground">
                        {CATEGORY_NAMES[o.category] ?? o.category}
                      </p>
                      {o.sample && (
                        <CardAction className="row-span-1 self-center">
                          <Badge variant="sample">Sample price</Badge>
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
        heading="Book a table"
        lead="Choose whichever way suits you. The hotel checks the date and replies. Nothing is reserved until the hotel confirms, and nothing is paid online."
        ready={[
          "The date, and the time you'd like",
          "How many guests are coming (up to 20)",
          "Any occasion or dietary needs",
        ]}
        request={{
          ...DINING_REQUEST,
          text: "Share your date, how many are coming and the time you'd like. The hotel replies by phone or email.",
        }}
        whatsappText={`Hello, I'd like to book a table at ${RESTAURANT_NAME}, Hotel Ganga Imperial.`}
      />
    </InteriorShell>
  );
}
