"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon, { NewTabNote } from "@/components/ui/icon";
import { CONTACT_ICON } from "@/components/layout/ContactActions";
import { Button } from "@/components/ui/button";
import { SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";
import type { ReserveAction } from "@/lib/types";
import { cn } from "@/lib/utils";

/** How much of the page's request button has to show between the navbar and the bar to count as on screen. */
const IN_VIEW_RATIO = 0.99;

/**
 * Call and WhatsApp: icon over a short label, 64px wide (52px on the narrowest phones), 48px tall. A tap presses
 * them in and turns them champagne for its moment; with a pointer, hovering turns them champagne and tilts the icon.
 */
const CONTACT_LINK =
  // gap-0.5 (2px) and min-w-13 (52px) are the bar's own existing measures.
  "group/contact grid min-h-12 min-w-16 content-center justify-items-center gap-0.5 font-label text-xs font-semibold text-foreground no-underline transition-[color,scale] duration-150 ease-out hover:text-champagne active:text-champagne motion-safe:active:scale-[0.94] max-xs:min-w-13";

/**
 * The phone bar (shown at ≤900px): Call, WhatsApp and the page's request button. Call and WhatsApp are always
 * in the same place (WCAG 3.2.6). The request button steps aside while the page's own request button
 * (`data-reserve-cta`) is fully on screen, so there is one filled button in view; the whole bar steps aside while
 * the on-screen keyboard is open, so it never covers the field being typed in. Not used on /book, which has its own
 * sticky summary.
 *
 * The `mobile-bar` class is a hook: while it is in the page, site.css sets `--bar-h` on <html> (the bar's height
 * plus the home-indicator inset), which the footer's bottom padding and the page's scroll padding use.
 */
export default function MobileBar({
  reserve,
  whatsappText = "Hello, I'd like to ask about a stay at Hotel Ganga Imperial.",
}: {
  reserve: ReserveAction;
  whatsappText?: string;
}) {
  const [typing, setTyping] = useState(false);
  const [pageButtonInView, setPageButtonInView] = useState(false);
  // The bar's height as laid out: 0 while it is hidden (wider screens), so no button needs to step aside.
  const [barHeight, setBarHeight] = useState(0);
  const barRef = useRef<HTMLElement>(null);
  const c = SITE_CONFIG.contact;
  const tel = telHref(c.phone);
  const whatsapp = whatsappHref(c.whatsapp, whatsappText);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const onResize = () => setTyping(viewport.height < window.innerHeight * 0.75);
    viewport.addEventListener("resize", onResize);
    return () => viewport.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !("ResizeObserver" in window)) return;
    const observer = new ResizeObserver(() => setBarHeight(Math.ceil(bar.getBoundingClientRect().height)));
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const buttons = document.querySelectorAll("[data-reserve-cta]");
    if (!barHeight || !buttons.length || !("IntersectionObserver" in window)) return;
    // Only the strip between the sticky navbar and the bar counts as on screen: a button under either of them (or
    // with only an edge showing) is not one the guest can see and tap, so the bar keeps its own.
    const headerHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 0;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= IN_VIEW_RATIO) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        setPageButtonInView(visible.size > 0);
      },
      { rootMargin: `-${headerHeight}px 0px -${barHeight}px 0px`, threshold: [0, IN_VIEW_RATIO] },
    );
    buttons.forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, [barHeight]);

  return (
    <nav
      ref={barRef}
      className={cn(
        "mobile-bar night fixed inset-x-0 bottom-0 z-(--z-sticky) hidden grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2 border-t border-night-line bg-night px-3 pt-2 transition-transform duration-200 ease-out print:hidden max-md:grid",
        // The home indicator's inset sits below the buttons.
        "pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]",
        typing && "translate-y-[110%]",
      )}
      aria-label="Contact us"
    >
      {tel && (
        <a className={CONTACT_LINK} href={tel}>
          <Icon name="phone" className={cn("size-5", CONTACT_ICON)} />
          <span>Call</span>
        </a>
      )}
      {whatsapp && (
        <a className={CONTACT_LINK} href={whatsapp} target="_blank" rel="noreferrer">
          <Icon name="chat" className={cn("size-5", CONTACT_ICON)} />
          <span>WhatsApp</span>
          <NewTabNote />
        </a>
      )}
      {/* Hidden (and out of the tab order) while the page's own request button is on screen: it sinks 8px as it
          fades, and rises back into place when it returns. `scale` keeps the button's own press-in smooth. */}
      <Button
        asChild
        className={cn(
          "transition-[background-color,opacity,visibility,translate,scale] duration-200 ease-out",
          pageButtonInView && "invisible opacity-0 motion-safe:translate-y-2",
        )}
      >
        <Link href={reserve.href}>{reserve.label}</Link>
      </Button>
    </nav>
  );
}
