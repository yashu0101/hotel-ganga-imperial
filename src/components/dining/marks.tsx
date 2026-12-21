import { FACILITIES } from "@/components/home/Facilities";
import { cn } from "@/lib/utils";

/** The restaurant's mark: the fork and knife the Services section draws for it. */
export const RESTAURANT_MARK = FACILITIES.find(f => f.id === "restaurant")?.icon;

/** Re-Treat Bar's mark, on the same 32 × 32 grid: a wine glass, the drink's line across its bowl, the stem and foot. */
export const BAR_MARK = (
  <>
    <path d="M9.5 4h13c0 6.6-2.7 11-6.5 11S9.5 10.6 9.5 4z" />
    <path d="M10 8.5h12M16 15v12.5M11 27.5h10" />
  </>
);

/** A venue's mark in strokes of the current colour, as the Services section draws its marks. Decorative. */
export function VenueMark({ mark, className }: { mark: React.ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn("size-10", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {mark}
    </svg>
  );
}
