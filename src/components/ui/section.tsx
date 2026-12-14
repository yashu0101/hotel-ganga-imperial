import * as React from "react";

import { cn } from "@/lib/utils";

// Page layout primitives for the guest site. Every section and its content follow the same rhythm:
// `py-section` (48–96px) between sections, `px-gutter` (20–40px) at the edges, 1200px of content.

/** A page section. `band` gives it the sandstone band background; `night` makes it a night panel. */
function Section({
  className,
  band = false,
  night = false,
  ...props
}: React.ComponentProps<"section"> & { band?: boolean; night?: boolean }) {
  return (
    <section
      data-slot="section"
      className={cn("py-section", band && "bg-band", night && "night", className)}
      {...props}
    />
  );
}

/** Centres content at the page width with the page gutters. */
function Container({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="container" className={cn("mx-auto w-full max-w-page px-gutter", className)} {...props} />;
}

/**
 * A section's heading block: the heading, then an optional lead paragraph. Below the fold, its children drift up in
 * turn as it scrolls into view (`data-reveal="head"`, MotionEffects; pass `data-reveal={undefined}` to opt out).
 */
function SectionHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="section-header"
      data-reveal="head"
      className={cn(
        "section-head mb-12 grid max-w-[720px] gap-4 max-sm:mb-8 [&>p]:m-0 [&>p]:text-base [&>p]:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Section, Container, SectionHeader };
