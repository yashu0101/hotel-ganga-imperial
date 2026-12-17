export function hotelToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function validDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
/** Requests can be made up to two years ahead, for at most 90 nights. */
export const MAX_DAYS_AHEAD = 730,
  MAX_NIGHTS = 90;
/** The ISO date `days` after an ISO date; "" when the input isn't one (e.g. a date still being typed). */
export function addDaysISO(iso: string, days: number) {
  if (!validDate(iso)) return "";
  return new Date(Date.parse(iso + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);
}
/**
 * What a link to /book fills in (the home dates bar, a room's "Request this room"): `checkin`, `checkout`, `guests`
 * and `rooms`, each kept only when the form would accept it, so a stale or edited link never opens with an error.
 * A missing or unusable check-out becomes the next day; a check-out without a usable arrival is dropped.
 */
export function prefillFromLink(search: string, today: string) {
  const q = new URLSearchParams(search);
  const whole = (value: string | null, min: number, max: number) => {
    if (!value || !/^\d+$/.test(value)) return null;
    const n = Number(value);
    return n >= min && n <= max ? n : null;
  };
  let checkin = q.get("checkin") ?? "",
    checkout = q.get("checkout") ?? "";
  if (!validDate(checkin) || checkin < today || checkin > addDaysISO(today, MAX_DAYS_AHEAD)) checkin = "";
  if (!checkin) checkout = "";
  else if (!validDate(checkout) || checkout <= checkin || checkout > addDaysISO(checkin, MAX_NIGHTS))
    checkout = addDaysISO(checkin, 1);
  return { checkin, checkout, guests: whole(q.get("guests"), 1, 20), rooms: whole(q.get("rooms"), 1, 10) };
}
export function dateError(checkin: unknown, checkout: unknown, overnight: boolean) {
  const today = hotelToday();
  if (!validDate(checkin) || checkin < today) return "Please choose a date from today onwards.";
  if (checkin > addDaysISO(today, MAX_DAYS_AHEAD))
    return "Requests can be made up to two years ahead. Please choose an earlier date.";
  if (overnight && !checkout) return "Please choose a check-out date.";
  if (checkout && (!validDate(checkout) || checkout <= checkin))
    return overnight ? "Check-out must be after check-in." : "The end date must be after the event date.";
  if (checkout && checkout > addDaysISO(checkin, MAX_NIGHTS))
    return `A request can cover up to ${MAX_NIGHTS} nights. For a longer stay, please call or WhatsApp us.`;
  return "";
}
/** Same rule in the browser and on the server: 10–15 digits, with only + space ( ) - as separators. */
export const PHONE_MAX_LENGTH = 25;
export function phoneError(value: unknown) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return "Please enter your phone number.";
  const digits = text.replace(/\D/g, "").length;
  if (text.length > PHONE_MAX_LENGTH || !/^\+?[0-9 ()-]+$/.test(text) || digits < 10 || digits > 15)
    return "Please enter a phone number of 10 to 15 digits, for example 98765 43210. For a number outside India, add the country code.";
  return "";
}
/** "Sat, 5 Dec, 2026" for an ISO date (YYYY-MM-DD); returns the input unchanged if it is not one. */
export function displayDate(iso: string, withYear = true) {
  if (!validDate(iso)) return iso;
  const day = new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  // "Sat, 5 Dec 2026": en-IN would put a comma before the year.
  return withYear ? day + " " + iso.slice(0, 4) : day;
}
export function cleanText(value: unknown, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function nightlyRate(value: string): number | null {
  const match = value.match(/^\s*(?:₹|INR\s*)?(\d[\d,]*(?:\.\d{1,2})?)(?:\s*\/\s*night|\s+per\s+night)?\s*$/i);
  if (!match) return null;
  const rate = Number(match[1].replaceAll(",", ""));
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

type RoomRates = { rate: string; doubleRate?: string };
const withoutPerNight = (rate: string) => rate.replace(/\s*(?:\/\s*night|per\s+night)\s*$/i, "").trim();
/**
 * A room's rates for guests: "₹5,000 single · ₹5,500 double" when it has a separate double-occupancy rate,
 * otherwise its one rate as entered ("" when it has none, so callers can say "On request"). The admin passes its own
 * words for single and double.
 */
export function rateText({ rate, doubleRate = "" }: RoomRates, words = { single: "single", double: "double" }) {
  const single = rate.trim(),
    double = doubleRate.trim();
  if (!double || double === single) return single;
  if (!single) return `${withoutPerNight(double)} ${words.double}`;
  return `${withoutPerNight(single)} ${words.single} · ${withoutPerNight(double)} ${words.double}`;
}

/**
 * A room's rates as guest pages show them, one per line and without "/night" (the page adds "per night + GST"):
 * ["₹5,000 single", "₹5,500 double"], or the one rate. [] when the room has none, so callers can say "On request".
 */
export function rateParts({ rate, doubleRate = "" }: RoomRates): string[] {
  const single = withoutPerNight(rate.trim()),
    double = withoutPerNight(doubleRate.trim());
  if (!double || double === single) return single ? [single] : [];
  if (!single) return [`${double} double`];
  return [`${single} single`, `${double} double`];
}

/**
 * The most guests a hall or package takes, read from its capacity text ("Up to 300 guests", "150 pax",
 * "100–150 guests" → the largest number); null when the text gives none.
 */
export function capacityGuests(capacity: string): number | null {
  const counts = (capacity.match(/\d[\d,]*/g) ?? []).map(n => Number(n.replaceAll(",", ""))).filter(n => n > 0);
  return counts.length ? Math.max(...counts) : null;
}

export type RateLine = { count: number; rate: number; occupancy?: "single" | "double" };

/**
 * The indicative nightly price for `rooms` rooms shared by `guests` guests. With a double rate, each room holds one
 * or two guests: as many rooms as the party allows are double, the rest single. Without one, every room is charged
 * the single rate (as before double rates existed). null when the room has no rate that can be worked out.
 */
export function stayRates(
  room: RoomRates,
  rooms: number,
  guests: number,
): { perNight: number; lines: RateLine[] } | null {
  const single = nightlyRate(room.rate),
    double = nightlyRate(room.doubleRate ?? "");
  const count = Math.max(1, Math.floor(rooms) || 1);
  if (!single || !double || single === double) {
    const only = single ?? double;
    return only ? { perNight: only * count, lines: [{ count, rate: only }] } : null;
  }
  const doubles = Math.min(count, Math.max(0, Math.floor(guests) - count));
  const lines: RateLine[] = [
    { count: count - doubles, rate: single, occupancy: "single" as const },
    { count: doubles, rate: double, occupancy: "double" as const },
  ].filter(line => line.count > 0);
  return { perNight: lines.reduce((sum, line) => sum + line.count * line.rate, 0), lines };
}

type CouponOffer = {
  title: string;
  discount: string;
  code?: string;
  validFrom: string;
  validTo: string;
  active: boolean;
  /** Days between today and arrival the offer needs (0 or absent: none). */
  minAdvanceDays?: number;
  /** Nights the stay must cover (0 or absent: none). */
  minNights?: number;
};
const nightsBetween = (checkin: string, checkout: string) =>
  Math.round((Date.parse(checkout + "T00:00:00Z") - Date.parse(checkin + "T00:00:00Z")) / 86_400_000);
/** Why the requested dates don't meet the offer's conditions, or "" when they do. */
export function offerConditionError(offer: CouponOffer, stay: { checkin: string; checkout: string }, today: string) {
  const notice = offer.minAdvanceDays ?? 0;
  if (notice > 0 && stay.checkin < addDaysISO(today, notice))
    return `The ${offer.title} needs check-in at least ${notice} ${notice === 1 ? "day" : "days"} from today.`;
  const nights = offer.minNights ?? 0;
  if (nights > 0 && (!stay.checkout || nightsBetween(stay.checkin, stay.checkout) < nights))
    return `The ${offer.title} needs a stay of at least ${nights} ${nights === 1 ? "night" : "nights"}.`;
  return "";
}
export const normalizeCoupon = (value: unknown) => cleanText(value, 30).toUpperCase();
/** An active offer whose code matches (case-insensitive) and whose validity window includes `today`. */
export function findCoupon<T extends CouponOffer>(offers: T[], code: string, today = hotelToday()): T | null {
  const wanted = normalizeCoupon(code);
  if (!wanted) return null;
  return (
    offers.find(
      o =>
        o.active &&
        normalizeCoupon(o.code) === wanted &&
        (!o.validFrom || o.validFrom <= today) &&
        (!o.validTo || today <= o.validTo),
    ) ?? null
  );
}
/** Percentage from an offer's badge text such as "20%" or "Save 15% off"; 0 when it is not a percentage. */
export function couponPercent(offer: Pick<CouponOffer, "discount">) {
  const pct = Number(offer.discount.match(/(\d{1,2})\s*%/)?.[1] ?? 0);
  return pct > 0 && pct < 100 ? pct : 0;
}
export interface Coupon {
  code: string;
  /** The offer's title. */
  title: string;
  /** From the offer's badge; 0 when it is not a percentage. */
  percent: number;
}
/**
 * What an entered offer code means, for the website form and staff alike: null when none was entered, otherwise the
 * matching current offer or an error to show. With the requested dates, the offer's conditions are checked too.
 */
export function resolveCoupon(
  offers: CouponOffer[],
  entered: unknown,
  today = hotelToday(),
  stay?: { checkin: string; checkout: string },
): null | { error: string; fix: string } | { coupon: Coupon } {
  const code = normalizeCoupon(entered);
  if (!code) return null;
  const offer = findCoupon(offers, code, today);
  // `fix` is what a guest can do about it, which the website adds to the message.
  if (!offer)
    return {
      error: "We don't recognise this offer code, or it has expired.",
      fix: "Please check it, or clear it to send your request without it.",
    };
  const condition = stay ? offerConditionError(offer, stay, today) : "";
  if (condition)
    return { error: condition, fix: "Change your dates, or clear the code to send your request without it." };
  return { coupon: { code, title: offer.title, percent: couponPercent(offer) } };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The optional email: "" when blank or valid, otherwise the message to show. */
export function emailError(value: unknown) {
  const email = typeof value === "string" ? value.trim() : "";
  return email && !EMAIL.test(email) ? "Please enter a valid email address, or leave this blank." : "";
}
/** The guest's name, phone and optional email: "" when valid, otherwise the message to show. */
export function contactError({ name, mobile, email }: { name: string; mobile: string; email: string }) {
  if (!name.trim()) return "Please enter your full name.";
  const phone = phoneError(mobile);
  if (phone) return phone;
  return emailError(email);
}

export type StayRoom = { id?: string; name: string; hidden?: boolean };
export type StayPackage = { name: string; active: boolean };
export type StayHall = { name: string; active: boolean };
/** A request for one banquet hall is stored as this prefix plus the hall's name, e.g. "Banquet hall - Lawn hall". */
export const HALL_PREFIX = "Banquet hall - ";
/** A room stay where the guest has no preference and the hotel suggests the room. Stored as the room type. */
export const ANY_ROOM = "Any room type";
const PACKAGE_PREFIX = "Banquet - ";

/** What a request is for, read from the request itself: a room stay, an event (hall or package), or dining. */
export function requestKind(b: { roomType: string; roomsRequested?: number }): "room" | "event" | "dining" {
  if (b.roomType === "Dining enquiry") return "dining";
  if (
    b.roomsRequested === 0 ||
    b.roomType === "Banquet hall" ||
    b.roomType.startsWith(PACKAGE_PREFIX) ||
    b.roomType.startsWith(HALL_PREFIX)
  )
    return "event";
  return "room";
}

/** The choice as the guest saw it: "Gold Package" for "Banquet - Gold Package", the hall's name for a hall. */
export function requestChoice(roomType: string) {
  if (roomType.startsWith(HALL_PREFIX)) return roomType.slice(HALL_PREFIX.length);
  if (roomType.startsWith(PACKAGE_PREFIX)) return roomType.slice(PACKAGE_PREFIX.length);
  return roomType;
}
export interface Stay {
  /** The room's current name, or the event / dining choice. */
  roomType: string;
  roomId?: string;
  /** 0 for events and dining. */
  roomsRequested: number;
  checkin: string;
  checkout: string;
  guests: number;
  event: boolean;
}
/**
 * What is being requested and when, with the website's rules: a visible room (by id, else by name), a banquet hall
 * not yet chosen ("Banquet hall"), an active hall by name, an active banquet package or a dining enquiry; 1–10 rooms;
 * valid dates from today; 1–20 guests (1–300 for events).
 * Used by the public form and by staff adding a booking, so both follow the same rules.
 */
export function resolveStay(
  b: Record<string, unknown>,
  rooms: StayRoom[],
  packages: StayPackage[],
  halls: StayHall[] = [],
): { error: string } | { stay: Stay } {
  const roomType = cleanText(b.roomType, 150),
    roomId = cleanText(b.roomId, 80);
  // Rooms are matched by id (the form sends it), so a rename between loading the form and sending it is harmless.
  const room = rooms.find(r => !r.hidden && (roomId ? r.id === roomId : r.name === roomType));
  const pkg = packages.find(p => p.active && "Banquet - " + p.name === roomType);
  // A hall switched off or renamed since the guest opened the form is refused, so the guest chooses again.
  const hall = halls.find(h => h.active && HALL_PREFIX + h.name === roomType);
  // "Any room type": a stay where the guest leaves the room to the hotel. No room is attached.
  const anyRoom = !room && roomType === ANY_ROOM;
  // A matched room is a room stay, whatever else the request names, so it keeps the room guest limit.
  const event = !room && !anyRoom && (roomType === "Banquet hall" || !!pkg || !!hall);
  if (!room && !anyRoom && !event && roomType !== "Dining enquiry")
    return {
      error: "The room, hall or package you chose is no longer offered. Please refresh the page and choose again.",
    };
  const roomStay = !!room || anyRoom;
  const roomsRequested = roomStay ? Number(b.roomsRequested ?? 1) : 0;
  if (roomStay && (!Number.isInteger(roomsRequested) || roomsRequested < 1 || roomsRequested > 10))
    return { error: "Please choose between 1 and 10 rooms." };
  const error = dateError(b.checkin, b.checkout, roomStay);
  if (error) return { error };
  const guests = Number(b.guests),
    maximum = event ? 300 : 20;
  if (!Number.isInteger(guests) || guests < 1 || guests > maximum)
    return { error: "Please enter between 1 and " + maximum + " guests." };
  return {
    stay: {
      roomType: room ? room.name : roomType,
      ...(room?.id ? { roomId: room.id } : {}),
      roomsRequested,
      checkin: b.checkin as string,
      checkout: typeof b.checkout === "string" ? b.checkout : "",
      guests,
      event,
    },
  };
}
