import InteriorShell from "@/components/layout/InteriorShell";
import NightOpening, { OpeningLinkDown } from "@/components/layout/NightOpening";
import { DINING_REQUEST } from "@/components/booking/BookingWays";
import { openingHours } from "@/components/home/Dining";
import DiningPageSwitch from "@/components/dining/DiningPageSwitch";
import DiningSwitcher from "@/components/dining/DiningSwitcher";
import MobileBar from "@/components/layout/MobileBar";
import HoursCard, { barCard } from "@/components/dining/HoursCard";
import { getDiningOptions, getSettings } from "@/lib/db";
import { BAR_NAME, DINING_TITLE, RESTAURANT_NAME } from "@/lib/config";

/**
 * The openings' two-line headings: the restaurant's name, then the rest of its full name in italic ("Triveni" /
 * "Multi-Cuisine Restaurant"); the bar's name, then "Bar" ("Re-Treat" / "Bar"). The h1 still reads as the full name.
 */
const RESTAURANT_TITLE: [string] | [string, string] = DINING_TITLE.startsWith(RESTAURANT_NAME + " ")
  ? [RESTAURANT_NAME, DINING_TITLE.slice(RESTAURANT_NAME.length + 1)]
  : [DINING_TITLE];
const BAR_SHORT = BAR_NAME.replace(/\s+Bar$/, "");
const BAR_TITLE: [string] | [string, string] = BAR_SHORT !== BAR_NAME ? [BAR_SHORT, "Bar"] : [BAR_NAME];

/**
 * /dining (the Triveni restaurant) and /dining/bar (Re-Treat Bar) share this frame (21 December 2026): the navbar, the
 * night opening, the two tabs (DiningSwitcher) and the footer. A layout stays in place when the guest moves between
 * the pages under it, so switching tabs never rebuilds the page: the opening's words and card change in place
 * (DiningPageSwitch), the open tab moves, the content below the tabs (each page's own) is swapped, and the view stays
 * where it is. Both openings are rendered here, on the server, and the open page picks its own.
 *
 * Menu options and drinks (Admin → Dining) and opening hours (Admin → Settings): the pages are static, refreshed every
 * 5 minutes and after edits (their `revalidate`).
 */
export default async function DiningLayout({ children }: { children: React.ReactNode }) {
  const [options, settings] = await Promise.all([getDiningOptions(), getSettings()]);
  const hasMenu = options.some(o => o.active && o.category !== "bar");
  const hasDrinks = options.some(o => o.active && o.category === "bar");
  const tabs = (current: "restaurant" | "bar") => (
    <DiningSwitcher current={current} restaurantHours={settings.restaurantHours} barHours={settings.barHours} />
  );
  return (
    // The pages open on their night panel, under the clear navbar (as /rooms does on its photo), and end with their own
    // request band, so the footer adds no invitation of its own.
    <InteriorShell
      overlay
      reserve={DINING_REQUEST}
      footerInvite={false}
      // The phone bar's WhatsApp message names the open page's place.
      mobileBar={
        <DiningPageSwitch
          restaurant={
            <MobileBar
              reserve={DINING_REQUEST}
              whatsappText={`Hello, I'd like to request a table at ${RESTAURANT_NAME}.`}
            />
          }
          bar={
            <MobileBar
              reserve={DINING_REQUEST}
              whatsappText={`Hello, I'd like to ask about ${BAR_NAME} at Hotel Ganga Imperial.`}
            />
          }
        />
      }
    >
      <DiningPageSwitch
        restaurant={
          <NightOpening
            titleId="dining-title"
            eyebrow="Dine with us"
            title={RESTAURANT_TITLE}
            lede={`Breakfast, lunch and dinner at ${RESTAURANT_NAME}, freshly prepared by our own chefs.`}
            links={
              <>
                {hasMenu && <OpeningLinkDown href="#menu">See the menu</OpeningLinkDown>}
                <a href="#book" className="text-sm text-foreground underline-offset-4">
                  Prefer to call or WhatsApp?
                </a>
              </>
            }
            aside={<HoursCard hours={openingHours({ restaurant: settings.restaurantHours })} />}
          />
        }
        bar={
          <NightOpening
            titleId="bar-title"
            eyebrow="Raise a glass"
            title={BAR_TITLE}
            lede={`Our bar at the hotel, for a relaxed drink after a day in Sarnath and Varanasi, or after dinner at ${RESTAURANT_NAME}.`}
            links={
              <>
                {hasDrinks && <OpeningLinkDown href="#drinks">See the drinks</OpeningLinkDown>}
                <a href="#visit" className="text-sm text-foreground underline-offset-4">
                  Prefer to call or WhatsApp?
                </a>
              </>
            }
            // The same HoursCard as the restaurant's, so switching tabs updates the card in place.
            aside={<HoursCard {...barCard(settings.barHours)} />}
          />
        }
      />
      <DiningPageSwitch restaurant={tabs("restaurant")} bar={tabs("bar")} />
      {children}
    </InteriorShell>
  );
}
