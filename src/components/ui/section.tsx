import * as React from "react";

import { cn } from "@/lib/utils";

// Page layout primitives for the guest site. Every section and its content follow the same rhythm:
// `py-section` (48–96px) between sections, `px-gutter` (20–40px) at the edges, 1200px of content.

/** A page section. `band` gives it the linen band background; `night` makes it a night panel. */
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

/**
 * The small champagne label above an editorial heading, after a ✦ (the rooms pages' "Stay with us"). Champagne-deep
 * on light pages for contrast, champagne on night panels and in the dark theme.
 */
function Eyebrow({ className, children, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("eyebrow m-0 flex items-center gap-3 text-champagne-deep dark:text-champagne", className)}
      {...props}
    >
      <span aria-hidden="true">✦</span>
      {children}
    </p>
  );
}

/**
 * A section's heading block in the rooms pages' editorial style: the eyebrow, a large serif heading, then an optional
 * lead paragraph. Its children drift up in turn as it scrolls into view, as SectionHeader's do.
 */
function EditorialHeader({
  eyebrow,
  id,
  title,
  className,
  children,
}: {
  eyebrow: string;
  /** The heading's id, for the section's aria-labelledby. */
  id: string;
  title: React.ReactNode;
  className?: string;
  /** The lead paragraph. */
  children?: React.ReactNode;
}) {
  return (
    <div data-reveal="head" className={cn("mb-12 grid max-w-[720px] gap-5 max-sm:mb-8", className)}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 id={id} className="m-0 font-heading text-5xl font-normal tracking-[-0.015em]">
        {title}
      </h2>
      {children && <p className="m-0 max-w-[60ch] text-base text-muted-foreground">{children}</p>}
    </div>
  );
}

export { Section, Container, SectionHeader, Eyebrow, EditorialHeader };
