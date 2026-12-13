import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import Dining from "@/components/Dining";
import BookingWays, { DINING_REQUEST } from "@/components/BookingWays";
import { getDiningOptions, getSettings } from "@/lib/db";
import { RESTAURANT_NAME } from "@/lib/config";
// Menu options (Admin → Dining) and opening hours (Admin → Settings): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/dining"),
  title: "Dining & menu | Hotel Ganga Imperial",
  description: `${RESTAURANT_NAME}, our multi-cuisine restaurant: breakfast to candlelit dinners prepared by our in-house chefs. Browse the menu and ask about dining or event catering.`,
};
export default async function Page() {
  const [options, settings] = await Promise.all([getDiningOptions(), getSettings()]);
  return (
    <InteriorShell reserve={DINING_REQUEST}>
      <div className="wrap page-intro">
        <span className="eyebrow">HOTEL GANGA IMPERIAL</span>
        <h1>Dining & menu</h1>
        <p>Explore the options below. Prices and inclusions are indicative and subject to hotel confirmation.</p>
      </div>
      <Dining options={options} hours={{ restaurant: settings.restaurantHours, bar: settings.barHours }} />
      <div className="wrap booking-ways-wrap">
        <BookingWays
          heading="Book a table"
          lead="Choose whichever way suits you. The hotel checks the date and replies. Nothing is reserved until the hotel confirms, and nothing is paid online."
          ready={[
            "The date, and the time you’d like",
            "How many guests are coming (up to 20)",
            "Any occasion or dietary needs",
          ]}
          request={{
            ...DINING_REQUEST,
            text: "Share your date, how many are coming and the time you’d like. The hotel replies by phone or email.",
          }}
          whatsappText={`Hello, I’d like to book a table at ${RESTAURANT_NAME}, Hotel Ganga Imperial.`}
        />
      </div>
    </InteriorShell>
  );
}
