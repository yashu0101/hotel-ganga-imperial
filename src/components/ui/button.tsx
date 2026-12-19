import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

// shadcn/ui Button in the AURELLE colours: one filled action per view (`default`/`cta`: forest green, white words,
// deep forest on hover; champagne on forest panels and in the dark theme); `outline` for everything else (a champagne
// edge, forest words, sand on hover); `link` in forest, warming to champagne on hover. 48px tall, square corners.
// Focus uses the site's global :focus-visible outline (forest; champagne on dark), so keyboard focus looks the same on
// every control. Every button presses in slightly; the filled ones are their own stacking context so motion.css can
// pass a lamp's sheen under the label on hover.
const FILLED = "relative isolate overflow-hidden bg-primary text-primary-foreground hover:bg-cta-hover";
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-sm border border-transparent text-center font-label text-sm font-semibold tracking-[0.01em] leading-[1.2] no-underline transition-[background-color,border-color,color,box-shadow,scale] duration-200 ease-out motion-safe:active:scale-[0.97] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.15em]",
  {
    variants: {
      variant: {
        default: FILLED,
        cta: FILLED,
        outline: "border-champagne bg-transparent text-brand hover:bg-accent dark:hover:bg-champagne-light/12",
        secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
        ghost: "text-brand hover:bg-accent dark:hover:bg-champagne-light/12",
        destructive: "bg-destructive text-surface hover:bg-destructive/90",
        // Champagne-deep on light (champagne itself is too faint to read as words there), sand on dark.
        link: "min-h-11 border-0 px-0 text-brand underline decoration-1 underline-offset-[0.25em] hover:text-champagne-deep hover:decoration-2 dark:hover:text-sand",
      },
      size: {
        default: "min-h-12 px-6 py-3",
        sm: "min-h-10 px-4 py-2",
        lg: "min-h-14 px-8 py-4 text-base",
        icon: "size-12",
        "icon-sm": "size-10",
      },
    },
    compoundVariants: [{ variant: "link", className: "min-h-11 px-0 py-0" }],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
