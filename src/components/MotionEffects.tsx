"use client";
import { useEffect } from "react";

/**
 * The site's only scroll motion: each section heading below the fold fades up once (300ms, 12px) as it comes into
 * view. Nothing else moves on its own. Skipped entirely when the guest prefers reduced motion.
 */
export default function MotionEffects() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const heads = Array.from(document.querySelectorAll(".section-head")).filter(
      el => el.getBoundingClientRect().top > window.innerHeight,
    );
    const observer = new IntersectionObserver(
      entries =>
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.remove("is-pending");
          observer.unobserve(entry.target);
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    heads.forEach(el => {
      el.classList.add("is-pending");
      observer.observe(el);
    });
    return () => {
      observer.disconnect();
      heads.forEach(el => el.classList.remove("is-pending"));
    };
  }, []);
  return null;
}
