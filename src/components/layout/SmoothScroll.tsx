"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

/** The page's one smooth-scroll instance (null: not running). */
let lenis: Lenis | null = null;

/** Scrolls the page to the top: smoothly through Lenis when it runs, else natively (smooth unless reduced motion). */
export function scrollToTop() {
  if (lenis) {
    lenis.scrollTo(0, { duration: 1.4 });
    return;
  }
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
}

/**
 * Smooth scrolling for the guest site (rendered once by the (website) layout, so it lasts from page to page and never
 * reaches the admin): a mouse wheel or trackpad glides the page to where it was sent instead of jumping in steps.
 *
 * Only where it helps and harms nothing:
 * - pointers that hover (mouse, trackpad); touch screens keep their own native scrolling;
 * - not with reduced motion (the guest's setting is checked when the page opens);
 * - it stops while a dialog or the full-screen menu is open (they lock the page), so only what is on top scrolls;
 * - links to a place on the page (`#menu`) keep the browser's own smooth scroll and focus behaviour;
 * - following a link to another page drops any glide still running, so the new page opens at its top.
 * Keyboard scrolling stays native. The scroll position is the real one, so scroll-linked CSS (parallax, the navbar)
 * follows it as before.
 */
export default function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const touch = !window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (touch || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const instance = new Lenis({
      autoRaf: true,
      lerp: 0.085,
      wheelMultiplier: 0.95,
      stopInertiaOnNavigate: true,
      // A box that scrolls on its own (a long text field, a wide table) keeps its native scrolling.
      allowNestedScroll: true,
      // A wheel over a dialog, the menu or anything marked data-lenis-prevent scrolls it natively.
      prevent: node => !!node.closest?.('dialog, [role="dialog"], [data-lenis-prevent]'),
    });
    lenis = instance;

    // Pause while something locks the page: Radix's full-screen menu marks <body data-scroll-locked>, the photo viewer
    // is a modal <dialog open>.
    const locked = () => document.body.hasAttribute("data-scroll-locked") || !!document.querySelector("dialog[open]");
    const sync = () => (locked() ? instance.stop() : instance.start());
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-scroll-locked", "open"],
    });

    return () => {
      observer.disconnect();
      instance.destroy();
      if (lenis === instance) lenis = null;
    };
  }, []);

  // A new page: forget any glide from the last one (the router has scrolled), and measure the new page's height.
  useEffect(() => {
    lenis?.reset();
    lenis?.resize();
  }, [pathname]);

  return null;
}
