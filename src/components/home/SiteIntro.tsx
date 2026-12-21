"use client";
import { useState } from "react";
import { GOLD_NAME } from "@/components/layout/gold-name";
import { HOTEL_TAGLINE } from "@/lib/config";
import { cn } from "@/lib/utils";

const ID = "site-intro";

/**
 * The home page's opening (motion.css block 12, .m-intro): on the night panel the hotel's name comes into focus in
 * gold leaf, a champagne line draws across under it and the tagline rises; then the panel lifts away from the hero
 * (about 1.8 seconds in all). It is CSS only, so it plays from the first paint, with or without JavaScript; it never
 * takes a click, and it is absent with reduced motion and in print.
 *
 * Only on a full load of the home page: when the guest comes back to it by a link, it isn't rendered. The server
 * always renders it; in the browser it is kept only while hydrating the page the server sent (its element is already
 * in the document then), and left out when React builds the home page fresh after a link.
 */
export default function SiteIntro() {
  const [show] = useState(() => typeof document === "undefined" || document.getElementById(ID) !== null);
  if (!show) return null;
  return (
    <div
      id={ID}
      aria-hidden="true"
      className="m-intro night bg-night bg-[radial-gradient(ellipse_60%_45%_at_50%_100%,color-mix(in_srgb,var(--champagne)_14%,transparent),transparent_70%)]"
    >
      <div className="m-intro-content grid justify-items-center gap-5 px-gutter text-center">
        <span className="m-intro-star text-sm text-champagne">✦</span>
        <span
          className={cn(
            "m-intro-name font-heading text-[clamp(1.75rem,1.2rem+2.4vw,3rem)] leading-none tracking-[0.18em] uppercase",
            GOLD_NAME,
          )}
        >
          Ganga Imperial
        </span>
        <span className="m-intro-line block h-px w-[min(220px,50vw)] bg-linear-to-r from-transparent via-champagne to-transparent" />
        <span className="m-intro-tagline eyebrow text-champagne-light">{HOTEL_TAGLINE}</span>
      </div>
    </div>
  );
}
