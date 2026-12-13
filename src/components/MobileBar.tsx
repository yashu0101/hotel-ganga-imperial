"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon, { NewTabNote } from "@/components/Icon";
import { SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";
import type { ReserveAction } from "@/lib/types";

/**
 * The phone bar (shown by CSS at ≤900px): Call, WhatsApp and the page's request button. Call and WhatsApp are always
 * in the same place (WCAG 3.2.6). The request button steps aside while the page's own request button
 * (`data-reserve-cta`) is on screen, so there is one filled button in view; the whole bar steps aside while the
 * on-screen keyboard is open, so it never covers the field being typed in. Not used on /book, which has its own
 * sticky summary.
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
    const buttons = document.querySelectorAll("[data-reserve-cta]");
    if (!buttons.length || !("IntersectionObserver" in window)) return;
    const visible = new Set<Element>();
    // The bottom of the screen is under the bar itself (taller on phones with a home indicator): a button hidden
    // there does not count as on screen.
    const barHeight = Math.ceil(barRef.current?.offsetHeight || 80);
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        setPageButtonInView(visible.size > 0);
      },
      { rootMargin: `0px 0px -${barHeight}px 0px` },
    );
    buttons.forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, []);

  return (
    <nav ref={barRef} className={"mobile-bar night" + (typing ? " is-hidden" : "")} aria-label="Contact the hotel">
      {tel && (
        <a href={tel}>
          <Icon name="phone" />
          <span>Call</span>
        </a>
      )}
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noreferrer">
          <Icon name="chat" />
          <span>WhatsApp</span>
          <NewTabNote />
        </a>
      )}
      <Link className={"btn btn-solid" + (pageButtonInView ? " is-stepped-aside" : "")} href={reserve.href}>
        {reserve.label}
      </Link>
    </nav>
  );
}
