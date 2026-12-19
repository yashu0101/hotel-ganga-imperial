import { cache } from "react";
import { getHalls, getRooms } from "@/lib/db";
import { logError } from "@/lib/log";
import type { HeaderMenu } from "@/lib/navigation";
import type { Hall, Room } from "@/lib/types";

/** What the navbar's full-screen menu counts: the rooms guests can see and the halls in use, in the order staff set. */
export function headerMenu(rooms: Room[], halls: Hall[]): HeaderMenu {
  return {
    rooms: rooms
      .filter(r => !r.hidden)
      .map(r => ({
        name: r.name,
        slug: r.slug,
        fromRate: (r.rate || "").replace(/\s*\/\s*night$/i, "").trim(),
        sampleRate: Boolean(r.sampleRate),
      })),
    halls: halls.filter(h => h.active).map(h => ({ name: h.name, slug: h.slug, capacity: h.capacity || "" })),
  };
}

/**
 * Loads what the navbar's menu counts once per render. When storage can't be read the page still renders: the menu
 * then shows no counts.
 */
export const getHeaderMenu = cache(async (): Promise<HeaderMenu | null> => {
  try {
    const [rooms, halls] = await Promise.all([getRooms(), getHalls()]);
    return headerMenu(rooms, halls);
  } catch (error) {
    logError("header.menu_failed", error);
    return null;
  }
});
