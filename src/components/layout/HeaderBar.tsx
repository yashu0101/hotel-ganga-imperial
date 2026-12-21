"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/layout/ThemeToggle";
import Icon, { NewTabNote } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { CONTACT_ICON } from "@/components/layout/ContactActions";
import { GOLD_NAME } from "@/components/layout/gold-name";
import { HOTEL_TAGLINE, SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";
import { NAV_LINKS, ROOM_REQUEST, type HeaderMenu } from "@/lib/navigation";
import type { ReserveAction } from "@/lib/types";
import { cn } from "@/lib/utils";

const WHATSAPP_TEXT = "Hello, I'd like to ask about a stay at Hotel Ganga Imperial.";

/** A top-level link in the bar's style (Radix's link styles reset to the bar's). */
const TOP_LINK = cn(
  navigationMenuTriggerStyle(),
  "flex-row gap-0 rounded-none py-0 hover:bg-transparent focus:bg-transparent data-[active=true]:bg-transparent data-[active=true]:hover:bg-transparent data-[active=true]:focus:bg-transparent",
);
/**
 * The request button, the bar's one button: outlined in the text colour, square, in spaced capitals, with an arrow.
 * On hover and keyboard focus it fills with the text colour and the arrow (REQUEST_ARROW) moves 4px along.
 */
const REQUEST_LINK =
  "group/request inline-flex min-h-11 items-center gap-3 rounded-none border border-current px-5.5 font-label text-xs font-semibold tracking-[0.14em] whitespace-nowrap text-foreground uppercase no-underline transition-[background-color,color,border-color] duration-350 ease-(--m-ease) hover:border-foreground hover:bg-foreground hover:text-background focus-visible:border-foreground focus-visible:bg-foreground focus-visible:text-background motion-reduce:transition-none";
const REQUEST_ARROW =
  "size-4 stroke-[1.25] transition-[translate] duration-350 ease-(--m-ease) motion-safe:group-hover/request:translate-x-1 motion-safe:group-focus-visible/request:translate-x-1";
/**
 * How long the bar takes to change between its two states: the background fading in and rising, the row rising, and
 * over the home photo the name, tagline and menu button changing colour with the background (the links and the
 * request button fade on their own, a little faster), so no word is ever dark on the photo for a moment.
 */
const SETTLE = "duration-450 ease-(--m-ease) motion-reduce:transition-none";
/** A link in the phone menu: champagne on hover, and the words move 4px along. */
const MENU_LINK_MOTION =
  "transition-[color,translate] duration-200 ease-out hover:text-champagne motion-safe:hover:translate-x-1 motion-safe:focus-visible:translate-x-1";

/**
 * The hotel's name in spaced serif capitals, in gold leaf that changes with the bar (GOLD_NAME, SETTLE), its tagline
 * under it in small spaced capitals led by a champagne hairline (champagne-deep on a light surface, where champagne is
 * too faint to read; champagne on night). `compact` is the phone size, without the tagline. Not a link: the navbar's
 * home link wraps it and carries the spoken name.
 */
function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="grid gap-[7px] leading-none whitespace-nowrap">
      <span
        className={cn(
          "font-heading tracking-[0.16em] uppercase",
          GOLD_NAME,
          SETTLE,
          compact ? "text-base" : "text-lg max-md:text-base",
        )}
      >
        Ganga Imperial
      </span>{" "}
      <span
        className={cn(
          "flex items-center gap-2.5 font-label text-[0.625rem] font-semibold tracking-[0.2em] text-champagne-deep uppercase transition-colors before:h-px before:w-[18px] before:bg-champagne dark:text-champagne",
          SETTLE,
          compact ? "hidden" : "max-sm:hidden",
        )}
      >
        {HOTEL_TAGLINE}
      </span>
    </span>
  );
}

/**
 * The bar at the top of every guest page, edge to edge: the hotel's name at the far left, the menu in the middle
 * (every item a plain link: Rooms goes straight to /rooms and Banquet to /banquet, the user's calls of 19 December
 * 2026), the request button at the far right. `reserve` is what the button opens; `null` leaves it out (on /book
 * itself). `menu` comes from `getHeaderMenu()` on the server: the full-screen menu counts the room types and halls
 * from it; without it (the error page) it shows no counts.
 *
 * At the top of a page the bar is clear: it shows the page under it. Once the page scrolls it settles into the page
 * colour with a blur and a soft shadow, and looks 72px tall instead of 88px. Only transforms move, never the layout:
 * the header's box stays 88px (`--header-top-h`) in the page's flow; its background layer fades in and rises 16px,
 * and its row (72px, `--header-h`) sits 8px low at the top and rises into the visible bar. The strip under the
 * scrolled bar belongs to the page (the box takes no pointer events, the row does). At ≤900px both are 64px.
 *
 * `overlay` (the home page, over its photo): at the top the row is a night panel with a clear background, so the
 * words are night ink at every width; once scrolled it is the same as everywhere else.
 *
 * At ≤1215px the links move into a full-screen menu (focus kept inside, Esc closes, the page stops scrolling); at
 * ≤900px the phone bar also takes over the request button.
 */
export default function HeaderBar({
  reserve = ROOM_REQUEST,
  menu = null,
  overlay = false,
}: {
  reserve?: ReserveAction | null;
  menu?: HeaderMenu | null;
  overlay?: boolean;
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

  // The menu belongs to the folded bar: once its Menu button is hidden again (a wider window, a rotated tablet, a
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
        "site-header pointer-events-none @container sticky top-0 z-(--z-header) h-header-top text-foreground print:hidden",
        scrolled && "is-scrolled",
      )}
    >
      {/* The bar's background: clear at the top; once scrolled, the page colour with a blur, risen 16px so 72px of it
          shows. Without backdrop-filter it is nearly opaque instead. */}
      <span
        aria-hidden="true"
        className={cn(
          "header-surface absolute inset-x-0 top-0 h-header-top bg-background/96 opacity-0 shadow-[0_1px_0_rgb(var(--shadow-rgb)/0.06),0_12px_30px_-22px_rgb(var(--shadow-rgb)/0.45)] transition-[opacity,translate] supports-[backdrop-filter]:bg-background/84 supports-[backdrop-filter]:backdrop-blur-[14px] supports-[backdrop-filter]:backdrop-saturate-110",
          SETTLE,
          scrolled && "translate-y-[calc(var(--header-h)-var(--header-top-h))] opacity-100",
        )}
      />
      {/* The brand and the tools take equal shares of the spare width, so the menu sits midway between them. */}
      <div
        className={cn(
          "pointer-events-auto relative flex h-header items-center gap-6 px-gutter transition-[translate] @max-7xl:gap-4",
          SETTLE,
          !scrolled && "translate-y-[calc((var(--header-top-h)-var(--header-h))/2)]",
          overlay && !scrolled && "night bg-transparent text-foreground",
        )}
      >
        <div className="flex flex-[1_0_auto] justify-start">
          <Link
            href="/"
            // `group`: the gold name catches the light while the link is hovered or focused (GOLD_NAME).
            className={cn("group flex min-h-11 items-center text-foreground no-underline transition-colors", SETTLE)}
            aria-label={`Hotel Ganga Imperial, ${HOTEL_TAGLINE}, home`}
          >
            <Wordmark />
          </Link>
        </div>

        {/* Five links fit from 1216px (76rem at the default font), beside the longest request label ("Enquire about
            this hall"): 28px apart up to 80rem, 36px up to 90rem, then 44px. The bar folds on its own width in rem,
            so a larger browser font folds it sooner instead of pushing the request button off screen. */}
        <NavigationMenu aria-label="Main" viewport={false} className="h-full flex-none @max-[76rem]:hidden">
          <NavigationMenuList className="gap-7 @min-[80rem]:gap-9 @min-[90rem]:gap-11">
            {NAV_LINKS.map(link => {
              const isCurrent = current(link.href);
              // Every item is a plain link: Rooms to /rooms, Banquet to /banquet (19 December 2026, no dropdowns).
              return (
                <NavigationMenuItem key={link.href}>
                  <NavigationMenuLink asChild active={isCurrent} className={TOP_LINK}>
                    <Link href={link.href} aria-current={isCurrent ? "page" : undefined}>
                      {link.label}
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              );
            })}
          </NavigationMenuList>
        </NavigationMenu>

        <div className="flex flex-[1_0_auto] items-center justify-end gap-4 whitespace-nowrap">
          {reserve && (
            <Link href={reserve.href} className={cn(REQUEST_LINK, "max-md:hidden")}>
              {reserve.label}
              <Icon name="arrow-right" className={REQUEST_ARROW} />
            </Link>
          )}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild ref={menuButton}>
              <button
                type="button"
                aria-label="Menu"
                className={cn(
                  "grid size-11 cursor-pointer place-items-center text-foreground transition-colors @min-[76rem]:hidden",
                  SETTLE,
                )}
              >
                {/* Strokes in currentColor, so forced colours (Windows High Contrast) still draws them. */}
                <svg aria-hidden="true" viewBox="0 0 22 14" width="22" height="14" fill="none" stroke="currentColor">
                  <path d="M0 1h22M0 7h22M0 13h22" />
                </svg>
              </button>
            </SheetTrigger>
            <SiteMenu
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
    </header>
  );
}

/** "4 room types", "1 hall"; "" when there are none. */
function menuCount(n: number, one: string, many: string): string {
  return n ? `${n} ${n === 1 ? one : many}` : "";
}

/**
 * The full-screen menu (phones, and wider bars once the links fold): the night palette over the whole screen. It
 * wipes down from the top as it opens and back up as it closes (`m-menu-panel`, motion.css block 9) while its rows
 * rise into place one after another (`m-menu-item`). The links in the display face, Rooms and Banquet with how many
 * there are beside them, then the request button, every way to reach the hotel and the light/dark switch. Above
 * 900px the links and the rest stand in two columns.
 */
function SiteMenu({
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
    "flex min-h-14 flex-1 items-center font-heading text-xl font-normal text-night-ink no-underline aria-[current=page]:text-champagne-light",
    MENU_LINK_MOTION,
  );
  // As the panel wipes down, its rows (`m-menu-item`, motion.css block 9) rise into place one after another.
  const step = (i: number) => ({ "--enter-i": i }) as CSSProperties;
  const counts: Record<string, string> = {
    "/rooms": menuCount(menu?.rooms.length ?? 0, "room type", "room types"),
    "/banquet": menuCount(menu?.halls.length ?? 0, "hall", "halls"),
  };
  const links = [...NAV_LINKS, { href: "/guest-information", label: "Policies and FAQs" }];
  return (
    // Portalled out of the header, so it carries the night palette itself.
    <SheetContent
      side="top"
      showCloseButton={false}
      aria-describedby={undefined}
      // Radix would focus the first button (it skips links): start at the top of the menu instead.
      onOpenAutoFocus={event => {
        event.preventDefault();
        firstLink.current?.focus();
      }}
      className="night m-menu-panel inset-0 h-dvh max-h-none w-full content-start gap-x-12 gap-y-0 overflow-y-auto border-0 bg-night px-gutter pb-[calc(2rem+env(safe-area-inset-bottom,0px))] md:grid md:grid-cols-[minmax(0,560px)_minmax(0,360px)] md:justify-between"
    >
      <div className="flex h-header-top shrink-0 items-center justify-between md:col-span-2">
        <span aria-hidden="true">
          <Wordmark compact />
        </span>
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetClose
          aria-label="Close menu"
          className="relative grid size-11 cursor-pointer place-items-center text-night-ink"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor">
            <path d="M1 1l14 14M15 1 1 15" />
          </svg>
        </SheetClose>
      </div>
      <nav aria-label="Main menu" className="min-w-0">
        <ul className="list-none">
          {links.map((link, i) => (
            <li
              key={link.href}
              className="m-menu-item flex items-center justify-between gap-4 border-b border-night-line"
              style={step(i)}
            >
              <Link
                ref={i === 0 ? firstLink : undefined}
                href={link.href}
                aria-current={current(link.href) ? "page" : undefined}
                onClick={close}
                className={bigLink}
              >
                {link.label}
              </Link>
              {counts[link.href] && (
                <span className="shrink-0 font-label text-[0.625rem] font-semibold tracking-[0.2em] text-night-muted uppercase">
                  {counts[link.href]}
                </span>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <div className="m-menu-item grid max-w-[420px] gap-3 pt-6 md:self-end md:pt-0" style={step(links.length)}>
        {reserve && (
          <Link
            href={reserve.href}
            onClick={close}
            className={cn(
              REQUEST_LINK,
              "justify-center border-champagne/80 text-night-ink hover:border-champagne hover:bg-champagne hover:text-night focus-visible:border-champagne focus-visible:bg-champagne focus-visible:text-night",
            )}
          >
            {reserve.label}
            <Icon name="arrow-right" className={REQUEST_ARROW} />
          </Link>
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
