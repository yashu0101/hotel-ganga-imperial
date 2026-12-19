import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The site's `eyebrow` utility (app.css) sets the font, size, weight, letter spacing and case, so an `eyebrow` passed to
// a component replaces the component's own classes for those (a Label's `text-sm font-semibold`, say).
const twMerge = extendTailwindMerge<"eyebrow">({
  extend: {
    classGroups: { eyebrow: ["eyebrow"] },
    conflictingClassGroups: {
      eyebrow: ["font-family", "font-size", "font-weight", "tracking", "leading", "text-transform"],
    },
  },
});

/** Joins class names and lets a later Tailwind class override an earlier one (shadcn/ui's helper). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
