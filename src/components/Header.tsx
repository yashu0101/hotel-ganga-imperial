"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import type { ReserveAction } from "@/lib/types";

// The one navbar, on every guest page. `id` is the home-page section the item marks while it is on screen. Items
// with an `href` open their own page (on it and the pages under it they are marked as the current page); the
// others go to their home-page section.
const items: { id: string; href?: string; label: string; desktop: string; detail: string }[] = [
  { id: "about", label: "Our story", desktop: "About", detail: "A warmer welcome" },
  { id: "rooms", href: "/rooms", label: "Rooms & suites", desktop: "Stay", detail: "Find your quiet retreat" },
  { id: "amenities", label: "Unwind", desktop: "Amenities", detail: "Pool, spa & everyday comforts" },
  { id: "events", href: "/celebrations", label: "Celebrate", desktop: "Celebrate", detail: "Make an occasion of it" },
  { id: "dining", href: "/dining", label: "Dine with us", desktop: "Dining", detail: "Good food, shared moments" },
  { id: "gallery", label: "Take a look", desktop: "Gallery", detail: "A glimpse of Ganga Imperial" },
  { id: "contact", href: "/contact", label: "Contact us", desktop: "Contact", detail: "Call, WhatsApp or find us" },
];

export const ROOM_REQUEST: ReserveAction = { href: "/book", label: "Request a reservation" };

/**
 * On the home page the bar is see-through over the hero until the page scrolls, and the dash follows the section
 * on screen. Elsewhere it is solid from the start and marks the current page. `reserve` is what the reservation
 * button opens; `null` leaves it out (on /book itself).
 */
export default function Header({ reserve = ROOM_REQUEST }: { reserve?: ReserveAction | null }) {
  const pathname = usePathname();
  const home = pathname === "/";
  const page = home
    ? ""
    : (items.find(item => item.href && (pathname === item.href || pathname.startsWith(item.href + "/")))?.id ?? "");
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");
  const nav = useRef<HTMLElement>(null);
  const links = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  // Condense the bar once the page has moved past the top.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // On the home page, track which section sits in the middle band of the viewport.
  useEffect(() => {
    if (!home) return;
    const sections = ["home", ...items.map(item => item.id)]
      .map(id => document.getElementById(id))
      .filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries)
          if (entry.isIntersecting) setActive(entry.target.id === "home" ? "" : entry.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [home]);
  const marked = home ? active : page;

  // Slide the brass dash under the active desktop link.
  useLayoutEffect(() => {
    const row = links.current;
    if (!row) return;
    const place = () => {
      const link = row.querySelector<HTMLElement>(`[data-section="${marked}"]`);
      row.style.setProperty("--mark-x", (link ? link.offsetLeft : 0) + "px");
      row.style.setProperty("--mark-w", (link ? link.offsetWidth : 0) + "px");
      row.toggleAttribute("data-has-active", Boolean(link));
    };
    place();
    window.addEventListener("resize", place);
    document.fonts?.ready.then(place);
    return () => window.removeEventListener("resize", place);
  }, [marked]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    nav.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
      if (e.key === "Tab") {
        const nodes = [
          button.current,
          ...Array.from(nav.current?.querySelectorAll<HTMLElement>("a,button") || []),
        ].filter(Boolean) as HTMLElement[];
        const index = nodes.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && index === 0) {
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
    <header
      className={
        "site-header" + (home ? "" : " is-solid") + (scrolled ? " is-scrolled" : "") + (open ? " menu-is-open" : "")
      }
    >
      <div className="bar">
        {home ? (
          <a href="#home" className="wordmark" aria-label="Hotel Ganga Imperial, home">
            <small>Hotel</small>Ganga Imperial
          </a>
        ) : (
          <Link href="/" className="wordmark" aria-label="Hotel Ganga Imperial, home" onClick={close}>
            <small>Hotel</small>Ganga Imperial
          </Link>
        )}
        <button
          ref={button}
          className="menu-btn"
          aria-controls="main-navigation"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          <span />
          <span />
        </button>
        <nav ref={nav} id="main-navigation" className={"nav" + (open ? " open" : "")} aria-label="Main">
          <p className="mobile-menu-intro">Make yourself at home.</p>
          <div className="nav-links" ref={links}>
            <span className="nav-mark" aria-hidden="true" />
            {items.map((item, index) => {
              const props = {
                "data-section": item.id,
                onClick: close,
                className: "menu-destination",
                style: { "--menu-order": index } as React.CSSProperties,
              };
              const label = (
                <>
                  <span className="desktop-menu-label">{item.desktop}</span>
                  <span className="mobile-menu-label">{item.label}</span>
                  <small>{item.detail}</small>
                </>
              );
              // On the home page a page link still shows the dash while its section is on screen, but it is not
              // "this location". A section link away from home is a plain link, so the home page loads afresh at
              // that section (its welcome gate stays closed for a visitor coming from this site).
              return item.href ? (
                <Link
                  href={item.href}
                  key={item.id}
                  aria-current={!home && page === item.id ? "page" : undefined}
                  {...props}
                >
                  {label}
                </Link>
              ) : (
                <a
                  href={(home ? "#" : "/#") + item.id}
                  key={item.id}
                  aria-current={home && active === item.id ? "location" : undefined}
                  {...props}
                >
                  {label}
                </a>
              );
            })}
          </div>
          <div className="nav-actions">
            <ThemeToggle menuLabel />
            {reserve && (
              <div className="menu-reservation">
                <Link className="cta" href={reserve.href} onClick={close}>
                  {reserve.label}
                </Link>
                <small>Share your dates. We handle the details.</small>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
