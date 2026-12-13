"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "@/components/BrandMark";
import ThemeToggle from "@/components/ThemeToggle";
import Icon, { NewTabNote } from "@/components/Icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  clickOnlyHandlers,
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PHOTOS, SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";
import { REQUEST_COPY } from "@/lib/request-copy";
import { NAV_LINKS, ROOM_REQUEST, type HeaderMenu, type MenuHall, type MenuRoom } from "@/lib/navigation";
import type { ReserveAction } from "@/lib/types";
import { cn } from "@/lib/utils";

const WHATSAPP_TEXT = "Hello, I'd like to ask about a stay at Hotel Ganga Imperial.";

/** A top-level link styled like the dropdown triggers (Radix's link styles reset to the bar's). */
const TOP_LINK = cn(
  navigationMenuTriggerStyle(),
  "flex-row gap-0 rounded-none py-0 hover:bg-transparent focus:bg-transparent data-[active=true]:bg-transparent data-[active=true]:hover:bg-transparent data-[active=true]:focus:bg-transparent",
);
/** A row inside a dropdown panel. */
const PANEL_ROW = "rounded-sm px-3 py-2.5";

/**
 * The night bar at the top of every guest page, edge to edge: the hotel's mark and name at the far left, the menu in
 * the middle (Rooms and Weddings & events open dropdowns when `menu` lists something), and the ways to reach the
 * hotel at the far right. `reserve` is what the request button opens; `null` leaves it out (on /book itself).
 * `menu` comes from `getHeaderMenu()` on the server; without it (the error page) every item is a plain link.
 * At ≤1100px the links move into a Sheet (focus kept inside, Esc closes, the page stops scrolling); at ≤900px the
 * phone bar also takes over the hotel's contacts and the request button.
 */
export default function HeaderBar({
  reserve = ROOM_REQUEST,
  menu = null,
}: {
  reserve?: ReserveAction | null;
  menu?: HeaderMenu | null;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const c = SITE_CONFIG.contact;
  const tel = telHref(c.phone);
  const whatsapp = whatsappHref(c.whatsapp, WHATSAPP_TEXT);
  const current = (href: string) => pathname === href || pathname.startsWith(href + "/");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The Sheet belongs to the folded bar: once its Menu button is hidden again (a wider window, a rotated tablet, a
  // smaller font) it closes and gives the page back.
  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      if (!menuButton.current?.offsetParent) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);
  const close = () => setOpen(false);

  return (
    <header
      className={cn(
        "site-header night @container sticky top-0 z-(--z-header) bg-night text-night-ink transition-shadow duration-200 motion-reduce:transition-none",
        scrolled && "is-scrolled shadow-lg",
      )}
    >
      {/* The brand and the tools take equal shares of the spare width, so the menu sits midway between them. */}
      <div className="flex h-header items-center gap-6 px-gutter @max-7xl:gap-4">
        <div className="flex flex-[1_0_auto] justify-start">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-3 text-night-ink no-underline"
            aria-label="Hotel Ganga Imperial, home"
          >
            <BrandMark className="max-md:size-9" />
            {/* The space keeps the accessible name matching the words on screen (WCAG 2.5.3). */}
            <span className="grid leading-none whitespace-nowrap">
              <small className="text-xs font-bold tracking-[0.12em] text-brass">Hotel</small>{" "}
              <span className="font-heading text-lg tracking-[-0.01em]">Ganga Imperial</span>
            </span>
          </Link>
        </div>

        {/* The bar folds on its own width in rem (68.8125rem = 1101px at the default font), so a larger browser font
            folds it sooner instead of pushing the request button off screen. */}
        <NavigationMenu aria-label="Main" clickOnly className="h-full flex-none @max-[68.8125rem]:hidden">
          <NavigationMenuList className="gap-0">
            {NAV_LINKS.map(link => {
              const isCurrent = current(link.href);
              const panel =
                link.href === "/rooms" && menu?.rooms.length ? (
                  <RoomsPanel rooms={menu.rooms} />
                ) : link.href === "/celebrations" && menu?.halls.length ? (
                  <CelebrationsPanel halls={menu.halls} />
                ) : null;
              return (
                <NavigationMenuItem key={link.href}>
                  {panel ? (
                    <>
                      <NavigationMenuTrigger {...clickOnlyHandlers} aria-current={isCurrent ? "page" : undefined}>
                        {link.label}
                      </NavigationMenuTrigger>
                      <NavigationMenuContent {...clickOnlyHandlers} className="p-0">
                        {panel}
                      </NavigationMenuContent>
                    </>
                  ) : (
                    <NavigationMenuLink asChild active={isCurrent} className={TOP_LINK}>
                      <Link href={link.href} aria-current={isCurrent ? "page" : undefined}>
                        {link.label}
                      </Link>
                    </NavigationMenuLink>
                  )}
                </NavigationMenuItem>
              );
            })}
          </NavigationMenuList>
        </NavigationMenu>

        <div className="flex flex-[1_0_auto] items-center justify-end gap-1 whitespace-nowrap">
          {tel && (
            <a
              className="group flex min-h-11 items-center gap-2.5 px-1 text-night-ink no-underline max-md:hidden"
              href={tel}
            >
              <span className="grid size-9 place-items-center rounded-full border border-night-line text-brass">
                <Icon name="phone" />
              </span>
              {/* The bar has no room for the number below 1280px: the icon stays, and the number stays its name. */}
              <span className="grid leading-tight whitespace-nowrap @max-7xl:sr-only">
                <span className="text-xs text-night-muted">Reservations</span>{" "}
                <span className="text-sm font-semibold tabular-nums group-hover:underline">{c.phone}</span>
              </span>
            </a>
          )}
          {whatsapp && (
            <Button asChild variant="ghost" size="icon" className="size-11 rounded-full text-foreground max-md:hidden">
              <a href={whatsapp} target="_blank" rel="noreferrer" aria-label="WhatsApp the hotel">
                <Icon name="chat" />
                <NewTabNote />
              </a>
            </Button>
          )}
          <ThemeToggle className="max-md:hidden" />
          {reserve && (
            <>
              <span aria-hidden="true" className="mx-1 h-6 w-px bg-night-line max-md:hidden" />
              <Button asChild variant="cta" className="min-h-11 px-5 max-md:hidden">
                <Link href={reserve.href}>{reserve.label}</Link>
              </Button>
            </>
          )}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild ref={menuButton}>
              <Button
                variant="outline"
                size="sm"
                className="min-h-11 gap-2.5 border-night-line px-3 text-night-ink @min-[68.8125rem]:hidden"
              >
                <span aria-hidden="true" className="h-2.5 w-[18px] border-y-2 border-current" />
                Menu
              </Button>
            </SheetTrigger>
            <PhoneMenu
              menu={menu}
              reserve={reserve}
              current={current}
              close={close}
              tel={tel}
              phone={c.phone}
              whatsapp={whatsapp}
            />
          </Sheet>
        </div>
      </div>
      {/* A brass hairline along the bottom of the bar, like the brass light strips on the building. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-brass/30" />
    </header>
  );
}

/** The phone menu: the same items in the display face, the room names under Rooms, then every way to reach the hotel. */
function PhoneMenu({
  menu,
  reserve,
  current,
  close,
  tel,
  phone,
  whatsapp,
}: {
  menu: HeaderMenu | null;
  reserve: ReserveAction | null;
  current: (href: string) => boolean;
  close: () => void;
  tel: string;
  phone: string;
  whatsapp: string;
}) {
  const firstLink = useRef<HTMLAnchorElement>(null);
  const bigLink =
    "flex min-h-14 items-center font-heading text-2xl text-night-ink no-underline aria-[current=page]:text-marigold";
  return (
    // Portalled out of the header, so it carries the night palette itself.
    <SheetContent
      side="right"
      aria-describedby={undefined}
      // Radix would focus the first button (it skips links): start at the top of the menu instead.
      onOpenAutoFocus={event => {
        event.preventDefault();
        firstLink.current?.focus();
      }}
      className="night w-full gap-0 overflow-y-auto border-l border-night-line sm:max-w-[420px]"
    >
      <div className="flex h-header shrink-0 items-center gap-3 px-gutter">
        <BrandMark className="size-9" />
        <SheetTitle className="font-heading text-lg font-normal">Menu</SheetTitle>
      </div>
      <nav aria-label="Main menu" className="px-gutter">
        <ul className="list-none">
          {NAV_LINKS.map(link => (
            <li key={link.href} className="border-b border-night-line">
              <Link
                ref={link.href === NAV_LINKS[0].href ? firstLink : undefined}
                href={link.href}
                aria-current={current(link.href) ? "page" : undefined}
                onClick={close}
                className={bigLink}
              >
                {link.label}
              </Link>
              {link.href === "/rooms" && menu?.rooms.length ? (
                <ul className="-mt-1 grid list-none pb-3">
                  {menu.rooms.map(room => (
                    <li key={room.slug}>
                      <Link
                        href={`/rooms/${room.slug}`}
                        aria-current={current(`/rooms/${room.slug}`) ? "page" : undefined}
                        onClick={close}
                        className="flex min-h-11 items-center text-sm text-night-muted no-underline hover:text-night-ink aria-[current=page]:text-marigold"
                      >
                        {room.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
          <li className="border-b border-night-line">
            <Link
              href="/guest-information"
              aria-current={current("/guest-information") ? "page" : undefined}
              onClick={close}
              className={bigLink}
            >
              Policies &amp; FAQs
            </Link>
          </li>
        </ul>
      </nav>
      <div className="grid max-w-[420px] gap-3 px-gutter pt-6 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
        {reserve && (
          <Button asChild variant="cta" className="w-full">
            <Link href={reserve.href} onClick={close}>
              {reserve.label}
            </Link>
          </Button>
        )}
        {tel && (
          <Button asChild variant="outline" className="w-full">
            <a href={tel}>
              <Icon name="phone" position="start" />
              Call {phone}
            </a>
          </Button>
        )}
        {whatsapp && (
          <Button asChild variant="outline" className="w-full">
            <a href={whatsapp} target="_blank" rel="noreferrer">
              <Icon name="chat" position="start" />
              WhatsApp
              <NewTabNote />
            </a>
          </Button>
        )}
        <ThemeToggle withLabel />
      </div>
    </SheetContent>
  );
}

/** Rooms: the night photo of the building leads to every room; each room shows its indicative "from" rate. */
function RoomsPanel({ rooms }: { rooms: MenuRoom[] }) {
  return (
    <div className="grid w-[min(680px,calc(100vw-2*var(--gutter)))] grid-cols-[240px_minmax(0,1fr)] gap-2 p-2">
      <NavigationMenuLink asChild className="relative justify-end overflow-hidden p-5 hover:bg-transparent">
        <Link href="/rooms" className="min-h-60 text-night-ink">
          <Image src={PHOTOS.exterior.src} alt="" fill sizes="240px" className="object-cover" />
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-night-deep via-night-deep/70 to-transparent"
          />
          <span className="relative font-heading text-lg leading-tight">All rooms &amp; rates</span>{" "}
          <span className="relative text-xs text-night-muted">Compare the facts and rates of every room type.</span>
        </Link>
      </NavigationMenuLink>
      <div className="flex min-w-0 flex-col">
        <ul className="grid list-none">
          {rooms.map(room => (
            <li key={room.slug}>
              <NavigationMenuLink asChild className={cn(PANEL_ROW, "flex-row items-center justify-between gap-4")}>
                <Link href={`/rooms/${room.slug}`}>
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-heading text-base">{room.name}</span>
                    {room.sampleRate && (
                      <Badge variant="outline" className="border-night-line text-night-muted">
                        Sample rate
                      </Badge>
                    )}
                  </span>{" "}
                  {room.fromRate && (
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      from <span className="font-semibold text-foreground">{room.fromRate}</span>
                    </span>
                  )}
                </Link>
              </NavigationMenuLink>
            </li>
          ))}
        </ul>
        <p className="mt-auto border-t border-border px-3 pt-3 pb-1 text-xs text-muted-foreground">
          {REQUEST_COPY.ratesNote}
        </p>
      </div>
    </div>
  );
}

/** Weddings & events: the overview, each hall in use with its capacity (when approved), then the packages. */
function CelebrationsPanel({ halls }: { halls: MenuHall[] }) {
  return (
    <div className="grid w-[min(600px,calc(100vw-2*var(--gutter)))] grid-cols-[220px_minmax(0,1fr)] gap-2 p-2">
      <NavigationMenuLink
        asChild
        className="justify-end border-t-2 border-brass bg-night-deep p-5 hover:bg-night-deep focus:bg-night-deep"
      >
        <Link href="/celebrations" className="min-h-48">
          <span className="font-heading text-lg leading-tight">Weddings &amp; events</span>{" "}
          <span className="text-xs text-muted-foreground">
            Banquet halls for weddings, receptions and family functions.
          </span>
        </Link>
      </NavigationMenuLink>
      <ul className="grid list-none content-start">
        {halls.map(hall => (
          <li key={hall.slug}>
            <NavigationMenuLink asChild className={PANEL_ROW}>
              <Link href={`/celebrations/halls/${hall.slug}`}>
                <span className="font-heading text-base">{hall.name}</span>{" "}
                {hall.capacity && <span className="text-xs text-muted-foreground">{hall.capacity}</span>}
              </Link>
            </NavigationMenuLink>
          </li>
        ))}
        <li>
          <NavigationMenuLink asChild className={PANEL_ROW}>
            <Link href="/celebrations/packages">
              <span className="font-heading text-base">Celebration packages</span>
            </Link>
          </NavigationMenuLink>
        </li>
      </ul>
    </div>
  );
}
