// What the rooms pages work out from the stored rooms: each room's photos, the list's filters and sort, the opening
// line on /rooms, a stay's indicative room charge, and an icon for each inclusion. Pure functions, shared by the
// server pages and the client filters and request panel.
import { PHOTOS, type Photo } from "@/lib/config";
import { dateError, nightlyRate, stayRates } from "@/lib/reservation";
import type { Room } from "@/lib/types";

/** Counts as guests read them: "Four room types". */
export const COUNTS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const countWord = (n: number) => COUNTS[n] ?? String(n);

/** At most this many photos on a room's page: the main photo and eight more. */
const MAX_PHOTOS = 9;
const KNOWN_PHOTOS = new Map(Object.values(PHOTOS).map(p => [p.src, p]));

/**
 * A room's photos for its page: the main photo, then the extra ones staff picked, each once. A photo the site knows
 * (`PHOTOS`) keeps its caption; any other is captioned with the room's name. The main photo is representative when
 * the room says so.
 */
export function roomPhotos(room: Pick<Room, "name" | "image" | "sample" | "photos">): Photo[] {
  const sources = [...new Set([room.image, ...(room.photos ?? [])].filter(Boolean))].slice(0, MAX_PHOTOS);
  return sources.map((src, i) => {
    const known = KNOWN_PHOTOS.get(src);
    return {
      src,
      caption: known?.caption ?? room.name,
      sample: (i === 0 && room.sample) || !!known?.sample,
    };
  });
}

/** The lowest nightly rate guests can read off a room (single or double); null when it has none. */
export function fromRate(room: Pick<Room, "rate" | "doubleRate">): number | null {
  const rates = [nightlyRate(room.rate), nightlyRate(room.doubleRate ?? "")].filter((r): r is number => r !== null);
  return rates.length ? Math.min(...rates) : null;
}

export type RoomSort = "ours" | "price-asc" | "price-desc";
export type RoomFilter = { sort: RoomSort; maxRate: number | null; includes: string[] };

/**
 * The rooms a guest's filters leave, in the order they chose. A room without a rate guests can read ("on request")
 * is never left out by price and sorts last; "ours" and ties keep the hotel's order.
 */
export function filterRooms(rooms: Room[], { sort, maxRate, includes }: RoomFilter): Room[] {
  const left = rooms.filter(room => {
    const rate = fromRate(room);
    if (maxRate !== null && rate !== null && rate > maxRate) return false;
    const items = new Set([...room.inRoom, ...room.services]);
    return includes.every(item => items.has(item));
  });
  if (sort === "ours") return left;
  const key = (room: Room) => {
    const rate = fromRate(room);
    return rate === null ? Infinity : sort === "price-asc" ? rate : -rate;
  };
  return [...left].sort((a, b) => key(a) - key(b));
}

/** Everything any room includes, in the order first listed: the choices under "Includes". */
export const roomInclusions = (rooms: Room[]) => [...new Set(rooms.flatMap(r => [...r.inRoom, ...r.services]))];

/** The price filter's range; null when fewer than two different rates can be read (a slider would do nothing). */
export function rateBounds(rooms: Room[]): { min: number; max: number } | null {
  const rates = [...new Set(rooms.map(fromRate).filter((r): r is number => r !== null))];
  return rates.length < 2 ? null : { min: Math.min(...rates), max: Math.max(...rates) };
}

/** The opening line on /rooms, from the rooms themselves: how many, and the most and least affordable. */
export function roomsLede(rooms: Room[]): string {
  if (!rooms.length) return "Tell us your dates and we'll suggest the room that suits your stay.";
  if (rooms.length === 1)
    return `Our ${rooms[0].name} in Sarnath. Tell us your dates and we'll reply with your room and rate.`;
  const byRate = rooms.some(r => fromRate(r) !== null)
    ? filterRooms(rooms, { sort: "price-asc", maxRate: null, includes: [] })
    : rooms;
  const first = byRate[0].name,
    last = byRate[byRate.length - 1].name;
  return `${countWord(rooms.length)} room types in Sarnath, from the ${first} to the ${last}. Tell us your dates and we'll suggest the one that suits your stay.`;
}

/**
 * The indicative room charge for a stay, before GST, as the /book estimate works it out (`stayRates`). null until
 * the dates make a valid stay, or when the room has no rate.
 */
export function stayEstimate(
  room: Pick<Room, "rate" | "doubleRate">,
  stay: { checkin: string; checkout: string; rooms: number; guests: number },
): { nights: number; total: number } | null {
  if (!stay.checkin || !stay.checkout || dateError(stay.checkin, stay.checkout, true)) return null;
  const rates = stayRates(room, stay.rooms, stay.guests);
  if (!rates) return null;
  const nights = Math.round(
    (Date.parse(stay.checkout + "T00:00:00Z") - Date.parse(stay.checkin + "T00:00:00Z")) / 86_400_000,
  );
  return { nights, total: rates.perNight * nights };
}

export type AmenityIcon =
  | "wifi"
  | "air"
  | "tv"
  | "desk"
  | "breakfast"
  | "seating"
  | "living"
  | "bath"
  | "drink"
  | "checkout"
  | "bed"
  | "space"
  | "bedding"
  | "other";

/** Keywords per icon, tried in order; the first match wins. */
const AMENITY_WORDS: [AmenityIcon, RegExp][] = [
  ["wifi", /wi-?fi/i],
  ["air", /air con/i],
  ["tv", /televis|\btv\b/i],
  ["desk", /desk/i],
  ["breakfast", /breakfast/i],
  ["seating", /sitting|lounge|chair/i],
  ["living", /living/i],
  ["bath", /toiletr|bath/i],
  ["drink", /drink/i],
  ["checkout", /check-?out/i],
  ["bed", /\bbeds?\b/i],
  ["space", /floor|space/i],
  ["bedding", /bedding|linen/i],
];

/** The icon for an inclusion as staff wrote it ("Complimentary breakfast" → breakfast); "other" when none fits. */
export const amenityIcon = (item: string): AmenityIcon =>
  AMENITY_WORDS.find(([, words]) => words.test(item))?.[0] ?? "other";
