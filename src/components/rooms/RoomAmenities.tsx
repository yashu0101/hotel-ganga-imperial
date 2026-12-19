import { AmenityIconGlyph } from "@/components/rooms/RoomRow";
import { amenityIcon } from "@/lib/rooms";

/**
 * What comes with a room, as a grid of icons over their words (three across from 601px, two on phones), each ruled
 * off below. The icon is chosen from the item's wording (`amenityIcon()`); one it doesn't recognise gets a neutral
 * mark. Each item rises in turn as the grid scrolls into view.
 */
export default function RoomAmenities({ items }: { items: string[] }) {
  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-x-6 p-0 sm:grid-cols-3" data-reveal-group="up">
      {items.map((item, i) => (
        <li key={i + "-" + item} className="grid content-start gap-3 border-b py-5">
          <AmenityIconGlyph name={amenityIcon(item)} className="size-7 text-champagne-deep dark:text-champagne" />
          <span className="text-sm">{item}</span>
        </li>
      ))}
    </ul>
  );
}
