"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Gap between elements that come into view together, and how many steps the stagger may grow to. */
const STAGGER_MS = 90;
const MAX_STEPS = 6;
/** Longest reveal (a long heading's last word) plus a margin: then the reveal class is cleared. */
const CLEAR_AFTER_MS = 2400;
/** How long a counter takes to count up to its figure. */
const COUNT_MS = 1600;
/** Words after this many rise together, so a long heading doesn't keep the guest waiting. */
const MAX_WORD_STEPS = 12;
const HEADING = /^H[1-3]$/;

/**
 * The heading a reveal plays on, when it is plain text: the revealed element itself (an h2 marked data-reveal) or a
 * heading block's (data-reveal="head") heading. A heading with markup inside (an italic word, a link) is left whole.
 */
function headingOf(el: HTMLElement): HTMLElement | null {
  const heading = HEADING.test(el.tagName)
    ? el
    : el.dataset.reveal === "head"
      ? Array.from(el.children).find(child => HEADING.test(child.tagName))
      : undefined;
  if (!(heading instanceof HTMLElement)) return null;
  const only = heading.childNodes.length === 1 ? heading.firstChild : null;
  return only?.nodeType === Node.TEXT_NODE && only.textContent?.trim() ? heading : null;
}

/**
 * Sets a heading's words in their own masks (motion.css block 12, .m-word) so they rise one after another, and returns
 * how to put the heading back as the plain text it was.
 */
function splitWords(heading: HTMLElement): () => void {
  const text = heading.textContent ?? "";
  const words = document.createDocumentFragment();
  text
    .trim()
    .split(/\s+/)
    .forEach((word, i) => {
      if (i) words.append(" ");
      const mask = document.createElement("span");
      const inner = document.createElement("span");
      mask.className = "m-word";
      inner.textContent = word;
      inner.style.setProperty("--w", String(Math.min(i, MAX_WORD_STEPS)));
      mask.append(inner);
      words.append(mask);
    });
  heading.classList.add("m-split");
  heading.replaceChildren(words);
  return () => {
    heading.classList.remove("m-split");
    heading.textContent = text;
  };
}

/** A figure that counts up ("300"): only whole numbers, with or without digit grouping. */
const COUNTABLE = /^\d{1,3}(,\d{2,3})*$|^\d+$/;

/**
 * Scroll reveals for the guest site (styles and the list of variants: src/app/motion.css, section 2).
 *
 * Every element marked `data-reveal` (or an element child of a `data-reveal-group`) that is below the fold when the
 * page opens is hidden (`is-pending`) and revealed once (`is-revealed`) as it scrolls into view. Elements that come
 * into view together are staggered in reading order. Nothing above the fold is touched, so the first screen never
 * waits; without JavaScript, with reduced motion and when printing, everything simply shows.
 *
 * A heading that is plain text rises word by word as it is revealed (splitWords), then is put back as plain text.
 * A figure marked `data-count` below the fold counts up from zero as it comes into view and ends on its exact text.
 *
 * Rendered by each page (home, InteriorShell), so it runs again for every page the guest opens; and again when the
 * address changes under a layout that stays (the dining tabs), so the page that comes in reveals as it scrolls too.
 */
export default function MotionEffects() {
  const pathname = usePathname();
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
    /** Headings set as words, and how to put each back. */
    const restores = new Map<HTMLElement, () => void>();

    const reveal = (el: HTMLElement, delay: number) => {
      const heading = headingOf(el);
      if (heading && !restores.has(heading)) restores.set(heading, splitWords(heading));
      el.style.setProperty("--reveal-delay", `${delay}ms`);
      el.classList.remove("is-pending");
      el.classList.add("is-revealed");
      const timer = window.setTimeout(() => {
        el.classList.remove("is-revealed");
        el.style.removeProperty("--reveal-delay");
        if (heading) {
          restores.get(heading)?.();
          restores.delete(heading);
        }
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

    // Counters: below the fold they wait at zero, then count up (fast, then settling) when they come into view.
    const frames = new Set<number>();
    const counters = new Map<HTMLElement, string>();
    const count = (el: HTMLElement) => {
      const text = counters.get(el)!;
      const target = Number(text.replace(/,/g, ""));
      const grouped = text.includes(",");
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / COUNT_MS);
        const value = Math.round(target * (1 - Math.pow(2, -10 * t)));
        el.textContent = t < 1 ? (grouped ? value.toLocaleString("en-IN") : String(value)) : text;
        if (t < 1) frames.add(requestAnimationFrame(step));
        else counters.delete(el);
      };
      frames.add(requestAnimationFrame(step));
    };
    const counterObserver = new IntersectionObserver(
      entries =>
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          counterObserver.unobserve(entry.target);
          count(entry.target as HTMLElement);
        }),
      { rootMargin: "0px 0px -12% 0px" },
    );
    document.querySelectorAll<HTMLElement>("[data-count]").forEach(el => {
      const text = el.textContent?.trim() ?? "";
      if (!COUNTABLE.test(text) || el.getBoundingClientRect().top <= fold || el.childNodes.length !== 1) return;
      counters.set(el, text);
      el.textContent = "0";
      counterObserver.observe(el);
    });

    // A printout shows everything, whether or not the guest scrolled to it.
    const showAll = () => {
      targets.forEach(el => el.classList.remove("is-pending"));
      counters.forEach((text, el) => (el.textContent = text));
    };
    window.addEventListener("beforeprint", showAll);

    return () => {
      observer.disconnect();
      counterObserver.disconnect();
      window.removeEventListener("beforeprint", showAll);
      timers.forEach(timer => window.clearTimeout(timer));
      frames.forEach(frame => cancelAnimationFrame(frame));
      counters.forEach((text, el) => (el.textContent = text));
      restores.forEach(restore => restore());
      targets.forEach(el => {
        el.classList.remove("is-pending", "is-revealed");
        el.style.removeProperty("--reveal-delay");
      });
    };
  }, [pathname]);
  return null;
}
