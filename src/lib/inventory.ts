import type { Booking, RateOverride, Room, RoomBlock } from "./types";

// Pure inventory and rate rules for instant room booking. Dates are YYYY-MM-DD; money is whole rupees.
// Online fields (source "online", "expired" payments, holdExpiresAt, the onlineBooking switch) are read
// through loose local shapes so this module stays free of runtime imports.

const UNPAID = ["pending", "failed", "expired"];

type HoldFields = { source?: string; paymentStatus?: string; holdExpiresAt?: string };

/** Each night from check-in up to (not including) check-out. */
export function stayNights(checkin: string, checkout: string): string[] {
  const nights: string[] = [];
  const end = Date.parse(checkout + "T00:00:00Z");
  for (let t = Date.parse(checkin + "T00:00:00Z"); t < end; t += 86_400_000) {
    nights.push(new Date(t).toISOString().slice(0, 10));
  }
  return nights;
}

/** Friday or Saturday night, from the ISO date (UTC, so the server's time zone does not matter). */
export function isWeekendNight(night: string): boolean {
  const day = new Date(night + "T00:00:00Z").getUTCDay();
  return day === 5 || day === 6;
}

/** An online booking whose payment has not completed: hidden from staff lists, but it may still hold a room. */
export function isUnpaidHold(b: Pick<Booking, "source" | "paymentStatus">): boolean {
  const { source, paymentStatus } = b as HoldFields;
  return source === "online" && UNPAID.includes(paymentStatus ?? "");
}

/** Whether a booking takes rooms right now: confirmed/checked-in, or an online payment still within its hold. */
export function occupies(b: Booking, now: Date): boolean {
  if (b.deletedAt || b.bookingStatus === "cancelled") return false;
  if ((b.roomsRequested ?? 1) <= 0) return false;
  if (b.bookingStatus === "confirmed" || b.bookingStatus === "checked-in") return true;
  const { source, paymentStatus, holdExpiresAt } = b as HoldFields;
  return (
    source === "online" && paymentStatus === "pending" && !!holdExpiresAt && Date.parse(holdExpiresAt) > now.getTime()
  );
}

/** Requests saved before roomId existed match the room's current name (rooms keep no earlier names). */
export function bookingMatchesRoom(b: Pick<Booking, "roomId" | "roomType">, room: Pick<Room, "id" | "name">): boolean {
  return b.roomId ? b.roomId === room.id : b.roomType === room.name;
}

export interface FreeInput {
  room: Pick<Room, "id" | "name" | "inventory">;
  blocks: RoomBlock[];
  bookings: Booking[];
  checkin: string;
  checkout: string;
  now: Date;
  ignoreBookingId?: string;
}

export interface NightFree {
  night: string;
  inventory: number;
  blocked: number;
  used: number;
  free: number;
}

/** Units left on each night of the stay. `free` goes negative when a night is overbooked. */
export function freeByNight(input: FreeInput): NightFree[] {
  const { room, blocks, bookings, checkin, checkout, now, ignoreBookingId } = input;
  const inventory = room.inventory ?? 0;
  const holding = bookings.filter(b => b.id !== ignoreBookingId && occupies(b, now) && bookingMatchesRoom(b, room));
  return stayNights(checkin, checkout).map(night => {
    const blocked = blocks
      .filter(x => x.roomId === room.id && x.from <= night && night < x.to)
      .reduce((sum, x) => sum + x.units, 0);
    const used = holding
      .filter(b => b.checkin <= night && night < b.checkout)
      .reduce((sum, b) => sum + (b.roomsRequested ?? 1), 0);
    return { night, inventory, blocked, used, free: inventory - blocked - used };
  });
}

/** Rooms available for the whole stay: the tightest night, never below 0. */
export function availableUnits(input: FreeInput): number {
  return Math.max(0, Math.min(...freeByNight(input).map(n => n.free)));
}

/** The rupee rate for one night: latest matching override, else weekend rate (when set), else base rate. */
export function rateForNight(
  room: Pick<Room, "id" | "baseRate" | "weekendRate">,
  overrides: RateOverride[],
  night: string,
): number {
  const match = overrides
    .filter(o => o.roomId === room.id && o.from <= night && night < o.to)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))[0];
  if (match) return match.rate;
  if (isWeekendNight(night) && (room.weekendRate ?? 0) > 0) return room.weekendRate as number;
  return room.baseRate ?? 0;
}

/** Instant booking needs the switch on, Razorpay configured, rooms to sell and a base rate. */
export function onlineBookable(room: Room, settings: { onlineBooking?: boolean }, razorpayReady: boolean): boolean {
  return settings.onlineBooking === true && razorpayReady && (room.inventory ?? 0) > 0 && (room.baseRate ?? 0) > 0;
}
