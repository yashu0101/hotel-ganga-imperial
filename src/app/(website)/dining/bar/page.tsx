import { canonical } from "@/lib/seo";
import BookingWays, { DINING_REQUEST } from "@/components/booking/BookingWays";
import BarVisitPanel from "@/components/dining/BarVisitPanel";
import DiningTabPage from "@/components/dining/DiningTabPage";
import MenuList from "@/components/dining/MenuList";
import { Container, EditorialHeader } from "@/components/ui/section";
import { getDiningOptions, getSettings } from "@/lib/db";
import { BAR_NAME, BAR_PATH, RESTAURANT_NAME } from "@/lib/config";

// Drinks (Admin → Dining, category "Re-Treat Bar") and the bar's hours (Admin → Settings): static, refreshed every
// 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical(BAR_PATH),
  title: `${BAR_NAME} | Hotel Ganga Imperial`,
  description: `${BAR_NAME}, our bar at Hotel Ganga Imperial in Sarnath, Varanasi: its opening hours, its drinks and how to reach us about the bar.`,
};

/**
 * Re-Treat Bar's own page (21 December 2026), laid out as the restaurant's /dining is. Its night opening (the bar's
 * name and its card with the hours; no breadcrumb, as the user asked on 21 December) and the tabs back to the
 * restaurant come from the dining layout (dining/layout.tsx); the page itself is the drinks beside the visit panel
 * (which stays in view from 981px; below that it follows the drinks) and the closing band, which pairs dinner at
 * Triveni with a drink at the bar. While staff have listed no drinks, the left column says to ask us instead.
 */
export default async function BarPage() {
  const [options, settings] = await Promise.all([getDiningOptions(), getSettings()]);
  const drinks = options.filter(o => o.active && o.category === "bar");
  return (
    <DiningTabPage side="right">
      <Container className="py-section">
        <div className="grid gap-x-16 gap-y-12 min-[981px]:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
          <section id="drinks" aria-labelledby="drinks-heading" className="min-w-0">
            {drinks.length > 0 ? (
              <>
                <EditorialHeader eyebrow="At the bar" id="drinks-heading" title="Drinks and prices">
                  Indicative prices, before GST.
                </EditorialHeader>
                <MenuList items={drinks} categories={false} />
              </>
            ) : (
              <EditorialHeader
                eyebrow="At the bar"
                id="drinks-heading"
                title="Ask us about the drinks"
                className="mb-0"
              >
                Our drinks list isn&apos;t online yet. Call or WhatsApp us and we&apos;ll tell you what&apos;s being
                served at the bar today.
              </EditorialHeader>
            )}
          </section>
          {/* Beside the drinks from 981px, staying in view as they scroll; under them below that. Below the fold, it
              rises in with the drinks. */}
          <div data-reveal="up" className="min-[981px]:col-start-2 min-[981px]:row-start-1">
            <BarVisitPanel
              hours={settings.barHours}
              className="max-[980px]:max-w-xl min-[981px]:sticky min-[981px]:top-[calc(var(--header-h)+1.5rem)]"
            />
          </div>
        </div>
      </Container>

      <BookingWays
        eyebrow="Dinner and a drink"
        heading={`Dinner at ${RESTAURANT_NAME}, then a drink at ${BAR_NAME}.`}
        lead="Request a table at our restaurant, or call or WhatsApp us about the bar."
        ready={[]}
        request={DINING_REQUEST}
        whatsappText={`Hello, I'd like to ask about ${BAR_NAME} at Hotel Ganga Imperial.`}
        note="Nothing is reserved until we confirm, and nothing is paid online."
      />
    </DiningTabPage>
  );
}
