import { test } from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.mjs";

const inv = load("src/lib/inventory.ts");
const now = new Date("2027-01-10T10:00:00Z");
const booking = (over = {}) => ({
  id: "b" + Math.random(),
  roomId: "7",
  roomType: "Deluxe Room",
  checkin: "2027-02-01",
  checkout: "2027-02-03",
  roomsRequested: 1,
  paymentStatus: "pending",
  bookingStatus: "pending",
  ...over,
});
const room = { id: "7", name: "Deluxe Room", inventory: 2 };
const stay = { checkin: "2027-02-01", checkout: "2027-02-03" };
const used = b => inv.freeByNight({ room, blocks: [], bookings: [b], now, ...stay })[0].used;

test("stayNights lists each night and excludes check-out", () => {
  assert.deepEqual(inv.stayNights("2027-01-30", "2027-02-02"), ["2027-01-30", "2027-01-31", "2027-02-01"]);
});

test("only confirmed, checked-in and unexpired holds occupy rooms", () => {
  const hold = (holdExpiresAt, over = {}) =>
    booking({ source: "online", paymentStatus: "pending", holdExpiresAt, ...over });
  for (const b of [
    booking(),
    booking({ bookingStatus: "cancelled" }),
    booking({ bookingStatus: "confirmed", deletedAt: "2027-01-01T00:00:00Z" }),
    booking({ bookingStatus: "checked-out" }),
    hold("2027-01-10T10:01:00Z", { bookingStatus: "cancelled" }),
    hold("2027-01-10T09:59:00Z"),
    booking({ bookingStatus: "confirmed", roomsRequested: 0 }),
  ]) {
    assert.equal(inv.occupies(b, now), false);
  }
  for (const b of [
    booking({ bookingStatus: "confirmed" }),
    booking({ bookingStatus: "checked-in" }),
    hold("2027-01-10T10:01:00Z"),
  ]) {
    assert.equal(inv.occupies(b, now), true);
  }
});

test("a request without roomId occupies the room with the same current name", () => {
  const confirmed = over => booking({ bookingStatus: "confirmed", ...over });
  assert.equal(used(confirmed({ roomId: undefined })), 1);
  assert.equal(used(confirmed({ roomId: undefined, roomType: "Old Deluxe" })), 0);
  assert.equal(used(confirmed({ roomId: "8" })), 0);
  const [first] = inv.freeByNight({ room, blocks: [], bookings: [confirmed({ roomId: undefined })], now, ...stay });
  assert.equal(first.free, 1);
});

const five = { id: "7", name: "Deluxe Room", inventory: 5 };
const threeNights = { checkin: "2027-02-01", checkout: "2027-02-04" };
const blocks = [{ id: "k", roomId: "7", from: "2027-02-02", to: "2027-02-03", units: 2, note: "", createdAt: "" }];
const big = booking({
  id: "big",
  bookingStatus: "confirmed",
  roomsRequested: 3,
  checkin: "2027-02-02",
  checkout: "2027-02-04",
});

test("free units subtract blocks and bookings on every night; the stay uses the tightest night", () => {
  const input = { room: five, blocks, bookings: [big], now, ...threeNights };
  assert.deepEqual(
    inv.freeByNight(input).map(n => n.free),
    [5, 0, 2],
  );
  assert.equal(inv.availableUnits(input), 0);
});

test("ignoreBookingId leaves a booking's own rooms out", () => {
  const input = { room: five, blocks, bookings: [big], now, ...threeNights, ignoreBookingId: "big" };
  assert.deepEqual(
    inv.freeByNight(input).map(n => n.free),
    [5, 3, 5],
  );
});

test("unpaid holds are pending, failed or expired online bookings", () => {
  for (const paymentStatus of ["pending", "failed", "expired"]) {
    assert.equal(inv.isUnpaidHold({ source: "online", paymentStatus }), true);
  }
  assert.equal(inv.isUnpaidHold({ source: "online", paymentStatus: "paid" }), false);
  assert.equal(inv.isUnpaidHold({ paymentStatus: "pending" }), false);
});

test("rates: latest override, then weekend, then base", () => {
  const r = { id: "7", baseRate: 4500, weekendRate: 5200 };
  const ov = (rate, createdAt) => ({
    id: "o" + rate,
    roomId: "7",
    from: "2027-02-01",
    to: "2027-02-02",
    rate,
    note: "",
    createdAt,
  });
  const older = ov(6000, "2027-01-01T00:00:00Z"),
    newer = ov(6500, "2027-01-02T00:00:00Z");
  for (const overrides of [
    [older, newer],
    [newer, older],
  ]) {
    assert.equal(inv.rateForNight(r, overrides, "2027-02-01"), 6500);
  }
  const overrides = [older, newer];
  assert.equal(inv.rateForNight(r, overrides, "2027-02-05"), 5200); // Friday
  assert.equal(inv.rateForNight(r, overrides, "2027-02-02"), 4500); // Tuesday
  assert.equal(inv.rateForNight({ ...r, weekendRate: 0 }, [], "2027-02-05"), 4500);
});

test("a room is bookable online only with the switch on, Razorpay ready, inventory and a base rate", () => {
  const r = { id: "7", name: "x", inventory: 2, baseRate: 4500 };
  const on = { onlineBooking: true };
  assert.equal(inv.onlineBookable(r, on, true), true);
  assert.equal(inv.onlineBookable(r, { onlineBooking: false }, true), false);
  assert.equal(inv.onlineBookable(r, on, false), false);
  assert.equal(inv.onlineBookable({ ...r, inventory: 0 }, on, true), false);
  assert.equal(inv.onlineBookable({ ...r, baseRate: 0 }, on, true), false);
});

test("weekend nights are Friday and Saturday only", () => {
  assert.equal(inv.isWeekendNight("2027-02-05"), true); // Friday
  assert.equal(inv.isWeekendNight("2027-02-06"), true); // Saturday
  assert.equal(inv.isWeekendNight("2027-02-07"), false); // Sunday
  assert.equal(inv.isWeekendNight("2027-02-04"), false); // Thursday
});

test("a booking's check-out night is free", () => {
  const leaving = booking({
    bookingStatus: "confirmed",
    roomsRequested: 2,
    checkin: "2027-02-01",
    checkout: "2027-02-03",
  });
  const rows = inv.freeByNight({
    room,
    blocks: [],
    bookings: [leaving],
    now,
    checkin: "2027-02-01",
    checkout: "2027-02-05",
  });
  assert.deepEqual(
    rows.map(n => n.free),
    [0, 0, 2, 2],
  );
});
