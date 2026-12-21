"use client";
import { ArrowUp } from "lucide-react";
import { scrollToTop } from "@/components/layout/SmoothScroll";

/**
 * "Back to top", at the foot of the footer: glides the page back to the top (SmoothScroll's glide where it runs, the
 * browser's smooth scroll elsewhere, at once with reduced motion) and puts keyboard focus on the navbar's first link,
 * so the next Tab continues from the top. On hover and keyboard focus its ring fills with champagne and the arrow
 * lifts.
 */
export default function BackToTop() {
  return (
    <button
      type="button"
      onClick={() => {
        scrollToTop();
        document.querySelector<HTMLElement>(".site-header a")?.focus({ preventScroll: true });
      }}
      className="group inline-flex min-h-11 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 font-label text-xs font-semibold tracking-[0.14em] text-night-ink uppercase"
    >
      Back to top
      <span className="grid size-9 place-items-center rounded-full border border-champagne/55 text-champagne transition-[background-color,border-color,color] duration-450 ease-(--m-ease) group-hover:border-champagne group-hover:bg-champagne group-hover:text-night group-focus-visible:border-champagne group-focus-visible:bg-champagne group-focus-visible:text-night motion-reduce:transition-none">
        <ArrowUp
          aria-hidden="true"
          className="size-4 stroke-[1.5] transition-[translate] duration-450 ease-(--m-ease) motion-safe:group-hover:-translate-y-0.5 motion-safe:group-focus-visible:-translate-y-0.5"
        />
      </span>
    </button>
  );
}
