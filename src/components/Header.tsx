"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import Icon, { NewTabNote } from "@/components/Icon";
import { SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";
import { NAV_LINKS, ROOM_REQUEST } from "@/lib/navigation";
import type { ReserveAction } from "@/lib/types";

const WHATSAPP_TEXT = "Hello, I'd like to ask about a stay at Hotel Ganga Imperial.";

/**
 * The night bar at the top of every guest page: the wordmark, the menu, the hotel's number, WhatsApp and the
 * reservation button. `reserve` is what that button opens; `null` leaves it out (on /book itself).
 * At ≤1100px the menu folds into a full-screen panel (focus kept inside, Esc closes, the page stops scrolling).
 */
export default function Header({ reserve = ROOM_REQUEST }: { reserve?: ReserveAction | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const c = SITE_CONFIG.contact;
  const tel = telHref(c.phone);
  const whatsapp = whatsappHref(c.whatsapp, WHATSAPP_TEXT);
  const current = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const close = () => setOpen(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
      if (e.key === "Tab") {
        const nodes = [
          button.current,
          ...Array.from(panel.current?.querySelectorAll<HTMLElement>("a,button") || []),
        ].filter(Boolean) as HTMLElement[];
        const index = nodes.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && index <= 0) {
          e.preventDefault();
          nodes[nodes.length - 1]?.focus();
        } else if (!e.shiftKey && index === nodes.length - 1) {
          e.preventDefault();
          nodes[0]?.focus();
        }
      }
    };
    const onResize = () => {
      if (window.innerWidth > 1100) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className={"site-header night" + (scrolled ? " is-scrolled" : "") + (open ? " is-open" : "")}>
      <div className="wrap header-bar">
        <Link href="/" className="wordmark" aria-label="Hotel Ganga Imperial, home" onClick={close}>
          {/* The space keeps the accessible name matching the words on screen (WCAG 2.5.3). */}
          <small>Hotel</small> <span>Ganga Imperial</span>
        </Link>

        <nav className="header-nav" aria-label="Main">
          <ul>
            {NAV_LINKS.map(link => (
              <li key={link.href}>
                <Link href={link.href} aria-current={current(link.href) ? "page" : undefined}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="header-tools">
          {tel && (
            <a className="header-phone" href={tel}>
              <Icon name="phone" position="start" />
              <span className="num">{c.phone}</span>
            </a>
          )}
          {whatsapp && (
            <a className="icon-btn" href={whatsapp} target="_blank" rel="noreferrer" aria-label="WhatsApp the hotel">
              <Icon name="chat" />
              <NewTabNote />
            </a>
          )}
          <ThemeToggle />
          {reserve && (
            <Link className="btn btn-solid header-cta" href={reserve.href}>
              {reserve.label}
            </Link>
          )}
          <button
            ref={button}
            type="button"
            className="menu-btn"
            aria-controls="site-menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <span className="menu-btn-lines" aria-hidden="true" />
            <span>{open ? "Close" : "Menu"}</span>
          </button>
        </div>
      </div>

      {/* The full-screen menu for phones and tablets: the same links, then every way to reach the hotel. */}
      <div ref={panel} id="site-menu" className="site-menu" hidden={!open}>
        <nav aria-label="Main menu">
          <ul>
            {NAV_LINKS.map(link => (
              <li key={link.href}>
                <Link href={link.href} aria-current={current(link.href) ? "page" : undefined} onClick={close}>
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/guest-information" onClick={close}>
                Policies & FAQs
              </Link>
            </li>
          </ul>
        </nav>
        <div className="site-menu-reach">
          {reserve && (
            <Link className="btn btn-solid" href={reserve.href} onClick={close}>
              {reserve.label}
            </Link>
          )}
          {tel && (
            <a className="btn btn-line" href={tel}>
              <Icon name="phone" position="start" />
              Call {c.phone}
            </a>
          )}
          {whatsapp && (
            <a className="btn btn-line" href={whatsapp} target="_blank" rel="noreferrer">
              <Icon name="chat" position="start" />
              WhatsApp
              <NewTabNote />
            </a>
          )}
          <ThemeToggle withLabel />
        </div>
      </div>
    </header>
  );
}
