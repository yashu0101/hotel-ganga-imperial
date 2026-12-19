import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import NightOpening, { OpeningLinkDown } from "@/components/layout/NightOpening";
import BookingWays, { DINING_REQUEST } from "@/components/booking/BookingWays";
import { openingHours } from "@/components/home/Dining";
import HoursCard from "@/components/dining/HoursCard";
import MenuList from "@/components/dining/MenuList";
import TableRequestPanel from "@/components/dining/TableRequestPanel";
import { Container, EditorialHeader } from "@/components/ui/section";
import { getDiningOptions, getSettings } from "@/lib/db";
import { DINING_TITLE, RESTAURANT_FULL_NAME, RESTAURANT_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";

// Menu options (Admin → Dining) and opening hours (Admin → Settings): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/dining"),
  title: `${DINING_TITLE} | Hotel Ganga Imperial`,
  description: `${RESTAURANT_FULL_NAME} at Hotel Ganga Imperial, Sarnath, Varanasi: breakfast, lunch and dinner by our own chefs, and catering for weddings and events.`,
};

/**
 * The heading's two lines: the restaurant's name, then the rest of its full name in italic ("Triveni" / "Multi-Cuisine
 * Restaurant"). The h1 still reads as the full name.
 */
const TITLE: [string] | [string, string] = DINING_TITLE.startsWith(RESTAURANT_NAME + " ")
  ? [RESTAURANT_NAME, DINING_TITLE.slice(RESTAURANT_NAME.length + 1)]
  : [DINING_TITLE];

/**
 * /dining in the rooms pages' editorial style (docs/superpowers/specs/2026-12-19-rooms-editorial-design.md), laid out
 * as a room's page is: a night opening with the restaurant's name and, in the frame a photo would have, its hours;
 * then the menu beside the request panel (which stays in view from 981px; below that it follows the menu); and the
 * closing band with every way to ask for a table.
 */
export default async function Page() {
  const [options, settings] = await Promise.all([getDiningOptions(), getSettings()]);
  const menu = options.filter(o => o.active);
  const hours = openingHours({ restaurant: settings.restaurantHours });
  const whatsappText = `Hello, I'd like to request a table at ${RESTAURANT_NAME}.`;
  return (
    // The page opens on its night panel, under the clear navbar (as /rooms does on its photo).
    <InteriorShell overlay reserve={DINING_REQUEST} whatsappText={whatsappText} footerInvite={false}>
      <NightOpening
        titleId="dining-title"
        eyebrow="Dine with us"
        title={TITLE}
        lede="Breakfast, lunch and dinner at Triveni, freshly prepared by our own chefs."
        links={
          <>
            {menu.length > 0 && <OpeningLinkDown href="#menu">See the menu</OpeningLinkDown>}
            <a href="#book" className="text-sm text-foreground underline-offset-4">
              Prefer to call or WhatsApp?
            </a>
          </>
        }
        aside={<HoursCard hours={hours} />}
      />

      <Container className="py-section">
        <div
          className={cn(
            "grid gap-x-16 gap-y-12",
            menu.length > 0 && "min-[981px]:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]",
          )}
        >
          {menu.length > 0 && (
            <section id="menu" aria-labelledby="menu-heading">
              <EditorialHeader eyebrow="On the menu" id="menu-heading" title="Menu and prices">
                Indicative prices, before GST. We confirm the final price when we reply to your request.
              </EditorialHeader>
              <MenuList items={menu} />
            </section>
          )}
          {/* Beside the menu from 981px, staying in view as it scrolls; under it below that. */}
          <div className="min-[981px]:col-start-2 min-[981px]:row-start-1">
            <TableRequestPanel
              responseTime={settings.responseTime}
              className="max-[980px]:max-w-xl min-[981px]:sticky min-[981px]:top-[calc(var(--header-h)+1.5rem)]"
            />
          </div>
        </div>
      </Container>

      <BookingWays
        eyebrow="Your table at Triveni"
        heading="Tell us your date. We'll reply about your table."
        lead="Choose whichever way suits you: the request form, a call or WhatsApp."
        ready={[
          "The date, and the time you'd like",
          "The number of guests (up to 20 online; please call for larger groups)",
          "Any occasion or dietary needs",
        ]}
        request={DINING_REQUEST}
        whatsappText={`Hello, I'd like to request a table at ${RESTAURANT_NAME}, Hotel Ganga Imperial.`}
        note="Nothing is reserved until we confirm, and nothing is paid online."
      />
    </InteriorShell>
  );
}
