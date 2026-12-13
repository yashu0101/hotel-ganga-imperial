"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Icon, { NewTabNote } from "@/components/Icon";
import { SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";
import type { ReserveAction } from "@/lib/types";

/**
 * The phone bar (shown by CSS at ≤900px): Call · WhatsApp · the page's request button, always in the same place
 * (WCAG 3.2.6). It steps aside while the on-screen keyboard is open, so it never covers the field being typed in.
 * Not used on /book, which has its own sticky summary.
 */
export default function MobileBar({
  reserve,
  whatsappText = "Hello, I'd like to ask about a stay at Hotel Ganga Imperial.",
}: {
  reserve: ReserveAction;
  whatsappText?: string;
}) {
  const [typing, setTyping] = useState(false);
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

  return (
    <nav className={"mobile-bar night" + (typing ? " is-hidden" : "")} aria-label="Contact the hotel">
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
      <Link className="btn btn-solid" href={reserve.href}>
        {reserve.label}
      </Link>
    </nav>
  );
}
