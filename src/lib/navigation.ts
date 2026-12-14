import { BAR_NAME } from "./config";
import type { ReserveAction } from "./types";

/**
 * The site's one menu, the same on every guest page. Each item is marked current on its page and the pages under it.
 * Kept out of Header.tsx (a client component) so server pages can read these values: an import from a "use client"
 * file is only a reference on the server.
 */
export const NAV_LINKS = [
  { href: "/rooms", label: "Rooms" },
  // The hotel's order (14 December 2026): Services and the bar sit before Dining. Both jump to a section.
  { href: "/#services", label: "Services" },
  { href: "/dining#bar", label: BAR_NAME },
  { href: "/dining", label: "Dining" },
  { href: "/celebrations", label: "Banquet" },
  { href: "/contact", label: "Contact" },
] as const;

/** What the navbar's button and the phone bar open on pages that aren't about dining or a celebration. */
export const ROOM_REQUEST: ReserveAction = { href: "/book", label: "Request a stay" };

/** A room in the navbar's Rooms dropdown. `fromRate` is the single-occupancy rate without "/night" ("" = none). */
export type MenuRoom = { name: string; slug: string; fromRate: string; sampleRate: boolean };
/** A hall in the navbar's Banquet dropdown. `capacity` is "" until the hotel approves it. */
export type MenuHall = { name: string; slug: string; capacity: string };
/** What the navbar's dropdowns list, loaded once on the server by `getHeaderMenu()`. */
export type HeaderMenu = { rooms: MenuRoom[]; halls: MenuHall[] };
