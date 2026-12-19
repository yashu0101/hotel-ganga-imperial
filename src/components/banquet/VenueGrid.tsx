import VenueIconGlyph from "@/components/ui/venue-icon";
import { venueIcon } from "@/lib/venues";

/**
 * A hall's uses or features, or a package's inclusions, as a grid of icons over their words (three across from 601px,
 * two on phones), each ruled off below: the room pages' "In the room" grid (RoomAmenities). The icon is chosen from
 * the item's wording (`venueIcon()`); one it doesn't recognise gets a neutral mark. Each item rises in turn as the
 * grid scrolls into view.
 */
export default function VenueGrid({ items, label }: { items: string[]; label?: string }) {
  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-x-6 p-0 sm:grid-cols-3" aria-label={label} data-reveal-group="up">
      {items.map((item, i) => (
        <li key={i + "-" + item} className="grid content-start gap-3 border-b py-5">
          <VenueIconGlyph name={venueIcon(item)} className="size-7 text-champagne-deep dark:text-champagne" />
          <span className="text-sm">{item}</span>
        </li>
      ))}
    </ul>
  );
}
