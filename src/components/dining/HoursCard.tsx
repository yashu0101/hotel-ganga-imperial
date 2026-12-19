import { FACILITIES } from "@/components/home/Facilities";
import { OpeningFrame } from "@/components/layout/NightOpening";
import { RESTAURANT_NAME } from "@/lib/config";

const mark = FACILITIES.find(f => f.id === "restaurant")?.icon;

/**
 * The /dining opening's aside, in the frame a photo would have (the restaurant has no photo yet, 17 December 2026):
 * an ivory card like a printed menu's, with the restaurant's mark and name, its opening hours from Admin → Settings
 * (left out while empty) and its meals. Ivory in both themes, so its words keep the light palette's colours.
 */
export default function HoursCard({ hours }: { hours: (readonly [string, string])[] }) {
  return (
    <OpeningFrame>
      <div className="grid aspect-4/3 content-center justify-items-center gap-3 border border-champagne/50 px-6 py-8 text-center max-xs:aspect-auto">
        <svg
          viewBox="0 0 32 32"
          aria-hidden="true"
          focusable="false"
          className="size-10 text-champagne-deep"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {mark}
        </svg>
        <p className="m-0 font-heading text-3xl leading-none text-forest">{RESTAURANT_NAME}</p>
        <p className="eyebrow m-0 text-stone-deep">Multi-cuisine restaurant</p>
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
        <p className="m-0 text-sm text-stone-deep">Breakfast · Lunch · Dinner</p>
      </div>
    </OpeningFrame>
  );
}
