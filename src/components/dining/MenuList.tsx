import { Badge } from "@/components/ui/badge";
import VenueIconGlyph from "@/components/ui/venue-icon";
import type { DiningOption } from "@/lib/types";
import type { VenueIcon } from "@/lib/venues";
import { cn } from "@/lib/utils";

const CATEGORY: Record<DiningOption["category"], { name: string; icon: VenueIcon }> = {
  breakfast: { name: "Breakfast", icon: "breakfast" },
  lunch: { name: "Lunch", icon: "lunch" },
  dinner: { name: "Dinner", icon: "dinner" },
  "room-service": { name: "Room service", icon: "room-service" },
  "event-catering": { name: "Event catering", icon: "catering" },
  bar: { name: "Drinks", icon: "bar" },
};

/** Prices as staff wrote them; one with a rupee amount in it is before GST and says so. */
const hasAmount = (price: string) => /\d/.test(price);

/**
 * The restaurant's menu (Admin → Dining) as an editorial list, in the rooms pages' type: each course's icon in a gold
 * ring, its meal in the label face, its name in the serif, its description, and its price on the right ("+ GST", and
 * "Example price" until the hotel approves it). One column on phones, the price under the words.
 *
 * `categories={false}` leaves the meal label out, for a list that is all one kind (Re-Treat Bar's drinks).
 *
 * Motion: the rows drift up in turn; they are not links, so hover only draws a champagne hairline along a row's rule.
 */
export default function MenuList({ items, categories = true }: { items: DiningOption[]; categories?: boolean }) {
  return (
    <ul className="m-0 list-none border-t p-0" data-reveal-group="up">
      {items.map(o => {
        const category = CATEGORY[o.category] ?? { name: o.category, icon: "other" as const };
        return (
          <li
            key={o.id}
            className="m-rule relative grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-start gap-x-5 gap-y-3 border-b py-7 max-sm:grid-cols-[2.75rem_minmax(0,1fr)]"
          >
            <span className="grid size-11 place-items-center rounded-full border border-champagne/60 text-champagne-deep dark:text-champagne">
              <VenueIconGlyph name={category.icon} className="size-5" />
            </span>
            <div className="grid min-w-0 gap-1.5">
              {categories && <p className="eyebrow m-0 text-muted-foreground">{category.name}</p>}
              <h3 className="m-0 font-heading text-3xl font-normal tracking-[-0.01em]">{o.name}</h3>
              {o.description && <p className="m-0 max-w-[56ch] text-sm text-muted-foreground">{o.description}</p>}
            </div>
            {/* Level with the name: below the meal's label when there is one. */}
            <div
              className={cn(
                "grid content-start justify-items-end gap-1 text-right max-sm:col-start-2 max-sm:justify-items-start max-sm:pt-0 max-sm:text-left",
                categories && "pt-6",
              )}
            >
              <span className="num font-heading text-xl leading-snug">{o.price}</span>
              {hasAmount(o.price) && <small className="text-xs text-muted-foreground">+ GST</small>}
              {o.sample && <Badge variant="sample">Example price</Badge>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
