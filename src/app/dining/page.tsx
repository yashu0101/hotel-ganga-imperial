import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import Dining from "@/components/Dining";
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
    <InteriorShell>
      <div className="wrap page-intro">
        <span className="eyebrow">HOTEL GANGA IMPERIAL</span>
        <h1>Dining & menu</h1>
        <p>Explore the options below. Prices and inclusions are indicative and subject to hotel confirmation.</p>
      </div>
      <Dining options={options} hours={{ restaurant: settings.restaurantHours, bar: settings.barHours }} />
    </InteriorShell>
  );
}
