import { canonical } from "@/lib/seo";
import BookingWays, { DINING_REQUEST } from "@/components/booking/BookingWays";
import BarTeaser from "@/components/dining/BarTeaser";
import DiningTabPage from "@/components/dining/DiningTabPage";
import MenuList from "@/components/dining/MenuList";
import TableRequestPanel from "@/components/dining/TableRequestPanel";
import { Container, EditorialHeader } from "@/components/ui/section";
import { getDiningOptions, getSettings } from "@/lib/db";
import { BAR_NAME, DINING_TITLE, RESTAURANT_FULL_NAME, RESTAURANT_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";

// Menu options (Admin → Dining) and opening hours (Admin → Settings): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/dining"),
  title: `${DINING_TITLE} | Hotel Ganga Imperial`,
  description: `${RESTAURANT_FULL_NAME} and ${BAR_NAME} at Hotel Ganga Imperial, Sarnath, Varanasi: meals by our own chefs, and catering for weddings and events.`,
};

/**
 * /dining, the Triveni restaurant, in the rooms pages' editorial style
 * (docs/superpowers/specs/2026-12-19-rooms-editorial-design.md). Its night opening and the tabs to Re-Treat Bar come
 * from the dining layout (dining/layout.tsx); the page itself is the menu beside the request panel (which stays in
 * view from 981px; below that it follows the menu), a preview of the bar (BarTeaser), and the closing band with every
 * way to ask for a table.
 */
export default async function Page() {
  const [options, settings] = await Promise.all([getDiningOptions(), getSettings()]);
  // The bar's drinks are listed on the bar's own page, not on the restaurant's menu.
  const menu = options.filter(o => o.active && o.category !== "bar");
  return (
    <DiningTabPage side="left">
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
          {/* Beside the menu from 981px, staying in view as it scrolls; under it below that. Below the fold, it rises in
              with the menu. */}
          <div data-reveal="up" className="min-[981px]:col-start-2 min-[981px]:row-start-1">
            <TableRequestPanel
              responseTime={settings.responseTime}
              className="max-[980px]:max-w-xl min-[981px]:sticky min-[981px]:top-[calc(var(--header-h)+1.5rem)]"
            />
          </div>
        </div>
      </Container>

      <BarTeaser hours={settings.barHours} />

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
    </DiningTabPage>
  );
}
