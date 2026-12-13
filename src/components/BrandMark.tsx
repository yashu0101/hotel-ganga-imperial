import { cn } from "@/lib/utils";

/**
 * Stand-in logo until the hotel sends its own: a brass "GI" monogram in a double ring, like the brass lettering on
 * the building. Decorative: the link around it carries the hotel's name. The letters come from CSS (`content`) so they
 * stay out of the link's text, which must match its spoken name (WCAG 2.5.3).
 */
export default function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-10 shrink-0 place-items-center rounded-full border border-brass/80 font-heading text-[0.9375rem] leading-none tracking-[0.04em] text-brass",
        "before:content-['GI'] after:absolute after:inset-[3px] after:rounded-full after:border after:border-brass/35",
        className,
      )}
    />
  );
}
