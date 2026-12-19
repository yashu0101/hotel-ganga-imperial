import { FACILITIES } from "@/components/home/Facilities";
import { RESTAURANT_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";

const mark = FACILITIES.find(f => f.id === "restaurant")?.icon;

/**
 * Stands in for a photo of the restaurant until the hotel sends a real one (17 December 2026): the stock photo used
 * before showed a bar counter, and the hotel has no bar. A quiet panel with the restaurant's mark and name, at the
 * photo's proportions. Decorative: the heading or summary beside it already names the restaurant.
 */
export default function RestaurantPlaceholder({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex aspect-[380/290] w-full flex-col items-center justify-center gap-3 bg-band p-6 text-center",
        className,
      )}
    >
      <svg
        viewBox="0 0 32 32"
        focusable="false"
        className="size-12 text-brass"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {mark}
      </svg>
      <span className="font-heading text-2xl leading-none text-brand">{RESTAURANT_NAME}</span>
      <span className="text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase">
        Multi-cuisine restaurant
      </span>
    </div>
  );
}
