import { BAR_MARK, RESTAURANT_MARK, VenueMark } from "@/components/dining/marks";
import { OpeningFrame } from "@/components/layout/NightOpening";
import { BAR_NAME, RESTAURANT_NAME } from "@/lib/config";

/**
 * A night panel's aside on /dining, in the frame a photo would have (there is no photo of the restaurant or the bar
 * yet, 17 and 21 December 2026): an ivory card like a printed menu's, with the place's mark and name, what kind of
 * place it is, its opening hours from Admin → Settings (left out while empty) and a closing line. Ivory in both
 * themes, so its words keep the light palette's colours. The restaurant's card by default; Re-Treat Bar's passes its
 * own.
 */
export default function HoursCard({
  hours,
  mark = RESTAURANT_MARK,
  name = RESTAURANT_NAME,
  kind = "Multi-cuisine restaurant",
  note = "Breakfast · Lunch · Dinner",
}: {
  hours: (readonly [string, string])[];
  /** Strokes on a 32 × 32 grid, as the Services section draws its marks. */
  mark?: React.ReactNode;
  name?: string;
  /** Under the name; "" leaves it out. */
  kind?: string;
  /** The last line; "" leaves it out. */
  note?: string;
}) {
  return (
    // One width for every card, whatever its words, so the restaurant's and the bar's match.
    <OpeningFrame className="md:w-80">
      <div className="grid aspect-4/3 content-center justify-items-center gap-3 border border-champagne/50 px-6 py-8 text-center max-xs:aspect-auto">
        <VenueMark mark={mark} className="text-champagne-deep" />
        <p className="m-0 font-heading text-3xl leading-none text-forest">{name}</p>
        {kind && <p className="eyebrow m-0 text-stone-deep">{kind}</p>}
        <span aria-hidden="true" className="my-1 h-px w-12 bg-champagne" />
        {hours.length > 0 && (
          <dl className="m-0 grid gap-1">
            {hours.map(([label, value]) => (
              <div key={label} className="grid gap-1">
                <dt className="eyebrow text-stone-deep">{label}</dt>
                <dd className="num m-0 font-heading text-2xl text-charcoal">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {note && <p className="m-0 text-sm text-stone-deep">{note}</p>}
      </div>
    </OpeningFrame>
  );
}

/** "Re-Treat Bar" as its card sets it: the name, then the kind of place under it. */
const BAR_SHORT = BAR_NAME.replace(/\s+Bar$/, "");

/**
 * Re-Treat Bar's card, as HoursCard's props: a wine glass, its name and its hours (Admin → Settings). The bar's
 * opening and /dining's preview of the bar both spread it into HoursCard, so the restaurant's card and the bar's are
 * one component, which a tab switch updates in place.
 */
export function barCard(hours: string) {
  return {
    hours: hours.trim() ? [["Opening hours", hours] as const] : [],
    mark: BAR_MARK,
    name: BAR_SHORT,
    kind: BAR_SHORT !== BAR_NAME ? "Bar" : "",
    note: "",
  };
}
