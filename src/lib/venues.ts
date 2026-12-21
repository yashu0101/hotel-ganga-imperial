// What the dining and banquet pages work out from the stored halls, packages and menu (the rooms pages' editorial
// layout, docs/superpowers/specs/2026-12-19-rooms-editorial-design.md, carried over to them): the opening line on
// /banquet, a hall's capacity split for its plate, and an icon for each use, feature, inclusion and menu course.
// Pure functions, shared by the server pages and the client request panel.
import { countWord } from "@/lib/rooms";
import type { Hall } from "@/lib/types";

/** The opening line on /banquet, from the halls themselves: how many there are. */
export function hallsLede(halls: Pick<Hall, "name">[]): string {
  const what =
    halls.length > 1
      ? `${countWord(halls.length)} halls for weddings, receptions, corporate events and family functions`
      : halls.length === 1
        ? "A hall for weddings, receptions, corporate events and family functions"
        : "Weddings, receptions, corporate events and family functions";
  return `${what}, with in-house catering and rooms for your guests in the same building.`;
}

/**
 * A capacity as staff wrote it ("Up to 300 guests"), split around its number for a hall's plate: "Up to", "300",
 * "guests". null when it has no number, so the plate shows the hall's name instead.
 */
export function capacityParts(capacity: string): { before: string; number: string; after: string } | null {
  const match = capacity.trim().match(/^(.*?)(\d[\d,]*)(.*)$/);
  if (!match) return null;
  return { before: match[1].trim(), number: match[2], after: match[3].trim() };
}

export type VenueIcon =
  | "wedding"
  | "reception"
  | "corporate"
  | "family"
  | "party"
  | "catering"
  | "decoration"
  | "sound"
  | "stage"
  | "lighting"
  | "hall"
  | "guests"
  | "floor"
  | "breakfast"
  | "lunch"
  | "dinner"
  | "room-service"
  | "bar"
  | "other";

/** Keywords per icon, tried in order; the first match wins. */
const VENUE_WORDS: [VenueIcon, RegExp][] = [
  ["wedding", /wedding|marriage|engagement/i],
  ["reception", /reception/i],
  ["corporate", /corporate|business|meeting|conference|seminar/i],
  ["family", /family/i],
  ["party", /birthday|party|anniversar|celebrat/i],
  ["room-service", /room service/i],
  ["catering", /cater|food|menu|buffet/i],
  ["lighting", /light/i],
  ["stage", /stage/i],
  ["decoration", /decor|floral|flower/i],
  ["sound", /sound|music|\bdj\b|audio/i],
  ["hall", /hall/i],
  ["guests", /guest|seat|capacity/i],
  ["floor", /floor|level/i],
  ["breakfast", /breakfast/i],
  ["lunch", /lunch|thali/i],
  ["dinner", /dinner|evening|à la carte|a la carte/i],
];

/** The icon for a hall's use or feature or a package's inclusion, as staff wrote it ("Hall decoration" → decoration);
 * "other" when none fits. */
export const venueIcon = (item: string): VenueIcon => VENUE_WORDS.find(([, words]) => words.test(item))?.[0] ?? "other";
