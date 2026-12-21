import { capacityParts } from "@/lib/venues";
import type { Hall } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Stands in for a hall's photo until the hotel sends real ones: the halls share one small representative photo, which
 * /banquet shows once, in its opening, rather than on every row. A night plate at the photo's proportions, framed by a
 * champagne hairline, with the hall's location, its capacity's number set large ("Up to / 300 / guests") or, when the
 * capacity has no number, the hall's name. Decorative: the words beside it say all of this.
 *
 * Hover or keyboard focus on the row (`group`) settles the number a little closer (.m-zoom). Below the fold the
 * number counts up from zero as it comes into view (`data-count`, MotionEffects).
 */
export default function HallPlate({
  hall,
  className,
}: {
  hall: Pick<Hall, "name" | "location" | "capacity">;
  className?: string;
}) {
  const parts = capacityParts(hall.capacity);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "night relative isolate grid aspect-3/2 place-items-center overflow-hidden bg-night p-8 text-center theme-dark:bg-night-deep",
        // A lamp's warmth from below, and the frame a little inside the edge.
        "bg-[radial-gradient(ellipse_70%_60%_at_50%_100%,color-mix(in_srgb,var(--champagne)_16%,transparent),transparent_70%)]",
        "after:pointer-events-none after:absolute after:inset-4 after:border after:border-champagne/40 md:after:inset-5",
        className,
      )}
    >
      <div className="m-zoom grid justify-items-center gap-3">
        {hall.location && <span className="eyebrow text-champagne">{hall.location}</span>}
        {parts ? (
          <span className="grid justify-items-center">
            {parts.before && <span className="font-heading text-2xl text-night-muted italic">{parts.before}</span>}
            <span
              data-count
              className="num font-heading text-[clamp(4.5rem,11vw,9rem)] leading-none font-normal tracking-[-0.03em] text-foreground"
            >
              {parts.number}
            </span>
            {parts.after && <span className="eyebrow mt-3 text-night-muted">{parts.after}</span>}
          </span>
        ) : (
          <span className="font-heading text-5xl text-foreground italic">{hall.name}</span>
        )}
      </div>
    </div>
  );
}
