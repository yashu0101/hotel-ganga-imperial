"use client";
import { ChevronDown } from "lucide-react";
import { AmenityIconGlyph } from "@/components/rooms/RoomRow";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { amenityIcon, type RoomFilter, type RoomSort } from "@/lib/rooms";

/** The price slider moves in steps of this many rupees. */
const STEP = 500;

export const NO_FILTER: RoomFilter = { sort: "ours", maxRate: null, includes: [] };

const SORTS: { value: RoomSort; label: string; short: string }[] = [
  { value: "ours", label: "Our order", short: "" },
  { value: "price-asc", label: "Price: low to high", short: "low to high" },
  { value: "price-desc", label: "Price: high to low", short: "high to low" },
];

const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
const TRIGGER =
  "gap-1.5 font-label text-xs font-semibold tracking-[0.06em] data-[state=open]:border-brass max-sm:gap-1 max-sm:px-3";
const LEGEND = "eyebrow mb-3 p-0 text-muted-foreground";

/**
 * The bar above the room list on /rooms, sticky under the navbar: how many rooms show, then Sort, Price and
 * Includes, each opening a small panel (keyboard: Enter or Space opens it, Esc closes it), and Clear once something
 * is set. A filter with nothing to choose between is left out (`bounds` null: fewer than two rates; fewer than two
 * inclusions). Without JavaScript the panels don't open and every room shows.
 */
export default function RoomFilters({
  filter,
  onChange,
  total,
  shown,
  bounds,
  inclusions,
}: {
  filter: RoomFilter;
  onChange: (filter: RoomFilter) => void;
  total: number;
  shown: number;
  bounds: { min: number; max: number } | null;
  inclusions: string[];
}) {
  const set = (changes: Partial<RoomFilter>) => onChange({ ...filter, ...changes });
  const active = filter.sort !== "ours" || filter.maxRate !== null || filter.includes.length > 0;
  const sortShort = SORTS.find(s => s.value === filter.sort)?.short;
  // The slider's top stop reaches the dearest rate even when the range isn't a whole number of steps.
  const top = bounds ? bounds.min + Math.ceil((bounds.max - bounds.min) / STEP) * STEP : 0;
  return (
    <section
      aria-label="Filter the rooms"
      className="sticky top-header z-20 border-b bg-background/92 backdrop-blur-md supports-[not(backdrop-filter:blur(1px))]:bg-background print:hidden"
    >
      {/* Up to 600px one row, scrolling sideways when the buttons don't all fit (the last one peeks in). */}
      <Container className="flex items-center gap-x-3 gap-y-2 py-3 sm:flex-wrap max-sm:gap-x-2 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:*:shrink-0">
        <p aria-live="polite" className="m-0 mr-auto pr-2 font-label text-sm font-semibold">
          {shown === total
            ? `${total} room type${total === 1 ? "" : "s"}`
            : `${shown} of ${total} room type${total === 1 ? "" : "s"}`}
        </p>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={TRIGGER}>
              Sort{sortShort && <span className="font-normal">: {sortShort}</span>}
              <ChevronDown aria-hidden="true" className="size-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64">
            <fieldset className="m-0 border-0 p-0">
              <legend className={LEGEND}>Sort the rooms</legend>
              <div className="grid gap-1">
                {SORTS.map(s => (
                  <label key={s.value} className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
                    <input
                      type="radio"
                      name="room-sort"
                      value={s.value}
                      checked={filter.sort === s.value}
                      onChange={() => set({ sort: s.value })}
                      className="size-4 accent-primary"
                    />
                    {s.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </PopoverContent>
        </Popover>

        {bounds && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={TRIGGER}>
                Price
                {filter.maxRate !== null && <span className="font-normal">: up to {rupees(filter.maxRate)}</span>}
                <ChevronDown aria-hidden="true" className="size-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72">
              <label htmlFor="room-price" className={LEGEND + " block"}>
                Highest nightly rate
              </label>
              <p className="num m-0 mb-3 font-heading text-2xl" aria-hidden="true">
                Up to {rupees(Math.min(filter.maxRate ?? bounds.max, bounds.max))}
              </p>
              <input
                id="room-price"
                type="range"
                min={bounds.min}
                max={top}
                step={STEP}
                value={filter.maxRate ?? top}
                aria-valuetext={"Up to " + rupees(Math.min(filter.maxRate ?? bounds.max, bounds.max)) + " per night"}
                onChange={e => {
                  const value = Number(e.target.value);
                  set({ maxRate: value >= bounds.max ? null : value });
                }}
                className="w-full accent-primary"
              />
              <div className="num mt-1 flex justify-between text-xs text-muted-foreground">
                <span>{rupees(bounds.min)}</span>
                <span>{rupees(bounds.max)}</span>
              </div>
              <p className="m-0 mt-3 text-xs text-muted-foreground">Per night, before GST.</p>
            </PopoverContent>
          </Popover>
        )}

        {inclusions.length > 1 && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={TRIGGER}>
                Includes
                {filter.includes.length > 0 && <span className="font-normal">: {filter.includes.length}</span>}
                <ChevronDown aria-hidden="true" className="size-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80">
              <fieldset className="m-0 border-0 p-0">
                <legend className={LEGEND}>Rooms that include</legend>
                <div className="grid max-h-[min(32rem,calc(var(--radix-popover-content-available-height)-4.5rem))] gap-0.5 overflow-y-auto">
                  {inclusions.map(item => (
                    <label key={item} className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={filter.includes.includes(item)}
                        onChange={e =>
                          set({
                            includes: e.target.checked
                              ? [...filter.includes, item]
                              : filter.includes.filter(i => i !== item),
                          })
                        }
                        className="size-4 shrink-0 accent-primary"
                      />
                      <AmenityIconGlyph name={amenityIcon(item)} className="text-bronze dark:text-brass" />
                      {item}
                    </label>
                  ))}
                </div>
              </fieldset>
            </PopoverContent>
          </Popover>
        )}

        {active && (
          <Button variant="link" size="sm" className="px-2 font-label text-xs" onClick={() => onChange(NO_FILTER)}>
            Clear
          </Button>
        )}
      </Container>
    </section>
  );
}
