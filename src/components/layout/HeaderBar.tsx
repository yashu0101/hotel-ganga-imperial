"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "@/components/layout/BrandMark";
import ThemeToggle from "@/components/layout/ThemeToggle";
import Icon, { NewTabNote } from "@/components/ui/icon";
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
import { CONTACT_ICON } from "@/components/layout/ContactActions";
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
/**
 * A row inside a dropdown panel. On hover and keyboard focus a brass bar grows along its left edge from the middle
 * (PANEL_TEXT nudges the words beside it 4px along).
 */
const PANEL_ROW =
  "group/row relative rounded-sm px-3 py-2.5 before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:scale-y-0 before:bg-brass before:transition-transform before:duration-300 before:ease-(--m-ease) hover:before:scale-y-100 focus-visible:before:scale-y-100 motion-reduce:before:transition-none";
/** The words of a dropdown row: they move 4px along while the row is hovered or focused. */
const PANEL_TEXT =
  "transition-[translate] duration-300 ease-(--m-ease) motion-safe:group-hover/row:translate-x-1 motion-safe:group-focus-visible/row:translate-x-1";
/** A link in the phone menu: brass on hover, and the words move 4px along. */
const MENU_LINK_MOTION =
  "transition-[color,translate] duration-200 ease-out hover:text-brass motion-safe:hover:translate-x-1 motion-safe:focus-visible:translate-x-1";

/**
 * The night bar at the top of every guest page, edge to edge: the hotel's mark and name at the far left, the menu in
 * the middle (Rooms and Banquet open dropdowns when `menu` lists something), and the ways to reach the
 * hotel at the far right. `reserve` is what the request button opens; `null` leaves it out (on /book itself).
 * `menu` comes from `getHeaderMenu()` on the server; without it (the error page) every item is a plain link.
 * At ≤1215px the links move into a Sheet (focus kept inside, Esc closes, the page stops scrolling); at ≤900px the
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
        "site-header night @container sticky top-0 z-(--z-header) bg-night text-night-ink transition-shadow duration-300 ease-out motion-reduce:transition-none",
        scrolled && "is-scrolled shadow-lg",
      )}
    >
      {/* The brand and the tools take equal shares of the spare width, so the menu sits midway between them. */}
      <div className="flex h-header items-center gap-6 px-gutter @max-7xl:gap-4">
        <div className="flex flex-[1_0_auto] justify-start">
          {/* `group/brand`: the mark catches the light while the link is hovered or focused (BrandMark). */}
          <Link
            href="/"
            className="group/brand flex min-h-11 items-center gap-3 text-night-ink no-underline"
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

        {/* Six links fit from 1216px (76rem at the default font). The bar folds on its own width in rem, so a larger
            browser font folds it sooner instead of pushing the request button off screen. */}
        <NavigationMenu aria-label="Main" clickOnly className="h-full flex-none @max-[76rem]:hidden">
          <NavigationMenuList className="gap-0">
            {NAV_LINKS.map(link => {
              const isCurrent = current(link.href);
              const panel =
                link.href === "/rooms" && menu?.rooms.length ? (
                  <RoomsPanel rooms={menu.rooms} />
                ) : link.href === "/banquet" && menu?.halls.length ? (
                  <BanquetPanel halls={menu.halls} />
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
            // On hover and focus the ring warms to brass, the handset tilts and the number's underline sweeps in.
            <a
              className="group group/contact flex min-h-11 items-center gap-2.5 px-1 text-night-ink no-underline max-md:hidden"
              href={tel}
            >
              <span className="grid size-9 place-items-center rounded-full border border-night-line text-brass transition-[border-color,background-color] duration-300 ease-out group-hover:border-brass/70 group-hover:bg-brass/10 group-focus-visible:border-brass/70 group-focus-visible:bg-brass/10">
                <Icon name="phone" className={CONTACT_ICON} />
              </span>
              {/* Beside six links the number fits from 1440px: below that the icon stays, and the number stays its name. */}
              <span className="grid leading-tight whitespace-nowrap @max-[90rem]:sr-only">
                <span className="text-xs text-night-muted">Reservations</span>{" "}
                <span className="m-sweep text-sm font-semibold tabular-nums">{c.phone}</span>
              </span>
            </a>
          )}
          {whatsapp && (
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="group/contact size-11 rounded-full text-foreground max-md:hidden"
            >
              <a
                href={whatsapp}
                target="_blank"
                rel="noreferrer"
                aria-label="Message us on WhatsApp (opens in a new tab)"
              >
                <Icon name="chat" className={CONTACT_ICON} />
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
                className="min-h-11 gap-2.5 border-night-line px-3 text-night-ink @max-[22.5rem]:min-w-11 @min-[76rem]:hidden"
              >
                <span aria-hidden="true" className="h-2.5 w-[18px] border-y-2 border-current" />
                {/* On a bar under 22.5rem (360px) the brand and the word don't both fit: the icon stays, the word is
                    still read out as the button's name. */}
                <span className="@max-[22.5rem]:sr-only">Menu</span>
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
      {/* A brass hairline along the bottom of the bar, like the brass light strips on the building. It brightens a
          little once the page scrolls under the bar. */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-px transition-colors duration-300 ease-out",
          scrolled ? "bg-brass/55" : "bg-brass/30",
        )}
      />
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
  const bigLink = cn(
    "flex min-h-14 items-center font-heading text-2xl text-night-ink no-underline aria-[current=page]:text-marigold",
    MENU_LINK_MOTION,
  );
  // As the panel slides in, its items (`m-menu-item`, motion.css block 9) drift up into place one after another.
  const step = (i: number) => ({ "--enter-i": i }) as CSSProperties;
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
          {NAV_LINKS.map((link, i) => (
            <li key={link.href} className="m-menu-item border-b border-night-line" style={step(i)}>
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
                        className="flex min-h-11 items-center text-sm text-night-muted no-underline transition-[color,translate] duration-200 ease-out hover:text-night-ink aria-[current=page]:text-marigold motion-safe:hover:translate-x-1 motion-safe:focus-visible:translate-x-1"
                      >
                        {room.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
          <li className="m-menu-item border-b border-night-line" style={step(NAV_LINKS.length)}>
            <Link
              href="/guest-information"
              aria-current={current("/guest-information") ? "page" : undefined}
              onClick={close}
              className={bigLink}
            >
              Policies and FAQs
            </Link>
          </li>
        </ul>
      </nav>
      <div
        className="m-menu-item grid max-w-[420px] gap-3 px-gutter pt-6 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]"
        style={step(NAV_LINKS.length + 1)}
      >
        {reserve && (
          <Button asChild variant="cta" className="w-full">
            <Link href={reserve.href} onClick={close}>
              {reserve.label}
            </Link>
          </Button>
        )}
        {tel && (
          <Button asChild variant="outline" className="group/contact w-full">
            <a href={tel}>
              <Icon name="phone" position="start" className={CONTACT_ICON} />
              Call {phone}
            </a>
          </Button>
        )}
        {whatsapp && (
          <Button asChild variant="outline" className="group/contact w-full">
            <a href={whatsapp} target="_blank" rel="noreferrer">
              <Icon name="chat" position="start" className={CONTACT_ICON} />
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

/**
 * Rooms: the night photo of the building leads to every room; each room shows its indicative "from" rate. On hover
 * and focus the photo zooms slowly and a brass hairline draws along its foot (m-zoom, m-rule).
 */
function RoomsPanel({ rooms }: { rooms: MenuRoom[] }) {
  return (
    <div className="grid w-[min(680px,calc(100vw-2*var(--gutter)))] grid-cols-[240px_minmax(0,1fr)] gap-2 p-2">
      <NavigationMenuLink
        asChild
        className="group m-rule relative justify-end overflow-hidden p-5 hover:bg-transparent"
      >
        <Link href="/rooms" className="min-h-60 text-night-ink">
          <Image src={PHOTOS.exterior.src} alt="" fill sizes="240px" className="m-zoom object-cover" />
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-night-deep via-night-deep/70 to-transparent"
          />
          <span className="relative font-heading text-lg leading-tight">All rooms and rates</span>{" "}
          <span className="relative text-xs text-night-muted">Every room type, what it includes and its rate.</span>
        </Link>
      </NavigationMenuLink>
      <div className="flex min-w-0 flex-col">
        <ul className="grid list-none">
          {rooms.map(room => (
            <li key={room.slug}>
              <NavigationMenuLink asChild className={cn(PANEL_ROW, "flex-row items-center justify-between gap-4")}>
                <Link href={`/rooms/${room.slug}`}>
                  <span className={cn("flex min-w-0 flex-wrap items-center gap-2", PANEL_TEXT)}>
                    <span className="font-heading text-base">{room.name}</span>
                    {room.sampleRate && (
                      <Badge variant="outline" className="border-night-line text-night-muted">
                        Example rate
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

/**
 * Banquet: the overview, each hall in use with its capacity (when approved), then the packages. The overview card
 * answers hover and focus with a brass hairline drawn along its foot (m-rule), echoing its brass top edge.
 */
function BanquetPanel({ halls }: { halls: MenuHall[] }) {
  return (
    <div className="grid w-[min(600px,calc(100vw-2*var(--gutter)))] grid-cols-[220px_minmax(0,1fr)] gap-2 p-2">
      <NavigationMenuLink
        asChild
        className="group m-rule relative justify-end border-t-2 border-brass bg-night-deep p-5 hover:bg-night-deep focus:bg-night-deep"
      >
        <Link href="/banquet" className="min-h-48">
          <span className="font-heading text-lg leading-tight">Banquet</span>{" "}
          <span className="text-xs text-muted-foreground">Halls for weddings, receptions and family functions.</span>
        </Link>
      </NavigationMenuLink>
      <ul className="grid list-none content-start">
        {halls.map(hall => (
          <li key={hall.slug}>
            <NavigationMenuLink asChild className={PANEL_ROW}>
              <Link href={`/banquet/halls/${hall.slug}`}>
                <span className={cn("font-heading text-base", PANEL_TEXT)}>{hall.name}</span>{" "}
                {hall.capacity && (
                  <span className={cn("text-xs text-muted-foreground", PANEL_TEXT)}>{hall.capacity}</span>
                )}
              </Link>
            </NavigationMenuLink>
          </li>
        ))}
        <li>
          <NavigationMenuLink asChild className={PANEL_ROW}>
            <Link href="/banquet/packages">
              <span className={cn("font-heading text-base", PANEL_TEXT)}>Banquet packages</span>
            </Link>
          </NavigationMenuLink>
        </li>
      </ul>
    </div>
  );
}
