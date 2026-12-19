"use client";
import { useEffect } from "react";

/** Gap between elements that come into view together, and how many steps the stagger may grow to. */
const STAGGER_MS = 90;
const MAX_STEPS = 6;
/** Longest reveal (the unveiled photo's settle) plus a margin: then the reveal class is cleared. */
const CLEAR_AFTER_MS = 1800;

/**
 * Scroll reveals for the guest site (styles and the list of variants: src/app/motion.css, section 2).
 *
 * Every element marked `data-reveal` (or an element child of a `data-reveal-group`) that is below the fold when the
 * page opens is hidden (`is-pending`) and revealed once (`is-revealed`) as it scrolls into view. Elements that come
 * into view together are staggered in reading order. Nothing above the fold is touched, so the first screen never
 * waits; without JavaScript, with reduced motion and when printing, everything simply shows.
 *
 * Rendered by each page (home, InteriorShell), so it runs again for every page the guest opens.
 */
export default function MotionEffects() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

    // A group's element children reveal one by one, each in the group's variant unless it names its own.
    document.querySelectorAll<HTMLElement>("[data-reveal-group]").forEach(group => {
      for (const child of Array.from(group.children)) {
        if (child instanceof HTMLElement && !child.dataset.reveal)
          child.dataset.reveal = group.dataset.revealGroup || "up";
      }
    });

    const fold = window.innerHeight;
    const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]")).filter(el => {
      const box = el.getBoundingClientRect();
      // Below the fold and laid out (an element inside a closed <details> or display:none has an empty box).
      return box.top > fold && box.height > 0;
    });
    const timers = new Set<number>();

    const reveal = (el: HTMLElement, delay: number) => {
      el.style.setProperty("--reveal-delay", `${delay}ms`);
      el.classList.remove("is-pending");
      el.classList.add("is-revealed");
      const timer = window.setTimeout(() => {
        el.classList.remove("is-revealed");
        el.style.removeProperty("--reveal-delay");
        timers.delete(timer);
      }, delay + CLEAR_AFTER_MS);
      timers.add(timer);
    };

    const observer = new IntersectionObserver(
      entries => {
        const entering = entries.filter(entry => entry.isIntersecting).map(entry => entry.target as HTMLElement);
        // Reading order: top to bottom, then left to right.
        const boxes = new Map(entering.map(el => [el, el.getBoundingClientRect()]));
        entering.sort((a, b) => boxes.get(a)!.top - boxes.get(b)!.top || boxes.get(a)!.left - boxes.get(b)!.left);
        entering.forEach((el, step) => {
          observer.unobserve(el);
          reveal(el, Math.min(step, MAX_STEPS) * STAGGER_MS + (Number(el.dataset.revealDelay) || 0));
        });
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    targets.forEach(el => {
      el.classList.add("is-pending");
      observer.observe(el);
    });

    // A printout shows everything, whether or not the guest scrolled to it.
    const showAll = () => targets.forEach(el => el.classList.remove("is-pending"));
    window.addEventListener("beforeprint", showAll);

    return () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", showAll);
      timers.forEach(timer => window.clearTimeout(timer));
      targets.forEach(el => {
        el.classList.remove("is-pending", "is-revealed");
        el.style.removeProperty("--reveal-delay");
      });
    };
  }, []);
  return null;
}
