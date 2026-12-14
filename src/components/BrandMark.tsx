import { cn } from "@/lib/utils";

/**
 * Stand-in logo until the hotel sends its own: a brass "GI" monogram in a double ring, like the brass lettering on
 * the building. Decorative: the link around it carries the hotel's name. The letters come from CSS (`content`) so they
 * stay out of the link's text, which must match its spoken name (WCAG 2.5.3).
 *
 * Inside a link marked `group/brand` (the navbar's home link) the brass catches the light on hover and keyboard
 * focus: both rings brighten, a soft glow settles round the mark and a sheen crosses it once.
 */
export default function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-brass/80 font-heading text-[0.9375rem] leading-none tracking-[0.04em] text-brass",
        "before:content-['GI'] after:absolute after:inset-[3px] after:rounded-full after:border after:border-brass/35",
        // Catching the light: the rings brighten and a glow settles (colour and shadow only).
        "transition-[border-color,box-shadow] duration-300 ease-out after:transition-colors after:duration-300",
        "group-hover/brand:border-brass group-hover/brand:shadow-[0_0_18px_-4px_var(--brass)] group-hover/brand:after:border-brass/75",
        "group-focus-visible/brand:border-brass group-focus-visible/brand:shadow-[0_0_18px_-4px_var(--brass)] group-focus-visible/brand:after:border-brass/75",
        className,
      )}
    >
      {/* The sheen: parked off the left edge, it crosses once on hover and snaps back unseen when the pointer leaves
          (the transition only exists in the hovered state), like the filled button's. */}
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-[105deg] from-transparent from-30% via-white/35 to-transparent to-70% motion-safe:group-hover/brand:translate-x-full motion-safe:group-hover/brand:transition-transform motion-safe:group-hover/brand:duration-700 motion-safe:group-hover/brand:ease-(--m-ease) motion-safe:group-focus-visible/brand:translate-x-full motion-safe:group-focus-visible/brand:transition-transform motion-safe:group-focus-visible/brand:duration-700 motion-safe:group-focus-visible/brand:ease-(--m-ease)" />
    </span>
  );
}
