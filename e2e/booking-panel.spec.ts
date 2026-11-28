import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { E2E_DB_FILE } from "./env";
import { hotelDate, signIn, skipWelcome, uniqueGuest } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
});

async function openNewBooking(page: Page) {
  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Requests\b/ })
    .click();
  await page.getByRole("button", { name: "New booking" }).click();
  await expect(page.getByRole("dialog", { name: "New booking" })).toBeVisible();
}

async function fillGuest(page: Page, name: string) {
  await page.locator("#bk-name").fill(name);
  await page.locator("#bk-mobile").fill("+91 98765 43210");
  await page.locator("#bk-email").fill("guest@example.com");
  await page.locator("#bk-city").fill("Varanasi");
  await page.locator("#bk-notes").fill("Late arrival");
}

async function submitAndCapture(page: Page) {
  const sent = page.waitForRequest(r => r.method() === "POST" && new URL(r.url()).pathname === "/api/bookings");
  await page.getByRole("button", { name: "Add booking" }).click();
  const body = (await sent).postDataJSON() as Record<string, unknown>;
  await expect(page.getByRole("dialog", { name: "New booking" })).toBeHidden();
  return body;
}

function saved(name: string) {
  const db = JSON.parse(readFileSync(E2E_DB_FILE, "utf8")) as { bookings: Record<string, unknown>[] };
  const record = db.bookings.find(b => b.name === name);
  expect(record, "the saved booking").toBeTruthy();
  return record!;
}

test("room and event bookings send and save exactly what they did before", async ({ page }) => {
  await openNewBooking(page);

  // Room booking: the first card is the first visible room, selected by default.
  const roomName = uniqueGuest("E2E Room Guest");
  const checkin = hotelDate(40);
  const checkout = hotelDate(43);
  await page.locator("#bk-checkin").fill(checkin);
  await page.locator("#bk-checkout").fill(checkout);
  await page.locator("#bk-roomsRequested").fill("2");
  await page.locator("#bk-guests").fill("3");
  await fillGuest(page, roomName);
  const roomBody = await submitAndCapture(page);

  expect(Object.keys(roomBody).sort()).toEqual(
    [
      "name",
      "mobile",
      "email",
      "city",
      "roomType",
      "roomId",
      "roomsRequested",
      "checkout",
      "checkin",
      "guests",
      "specialRequests",
      "bookingStatus",
    ].sort(),
  );
  expect(roomBody).toMatchObject({
    name: roomName,
    mobile: "+91 98765 43210",
    email: "guest@example.com",
    city: "Varanasi",
    checkin,
    checkout,
    guests: 3,
    roomsRequested: 2,
    specialRequests: "Late arrival",
    bookingStatus: "confirmed",
  });
  expect(typeof roomBody.roomType).toBe("string");
  expect(roomBody.roomId).toBeTruthy();
  expect(saved(roomName)).toMatchObject({
    roomType: roomBody.roomType,
    roomId: roomBody.roomId,
    checkin,
    checkout,
    guests: 3,
    roomsRequested: 2,
    bookingStatus: "confirmed",
    source: "staff",
    city: "Varanasi",
    specialRequests: "Late arrival",
  });

  // Banquet hall: no room-only fields are sent.
  await page.getByRole("button", { name: "New booking" }).click();
  await page.locator("label.adm-type-card", { hasText: "Banquet hall" }).click();
  const eventName = uniqueGuest("E2E Event Guest");
  const day = hotelDate(50);
  await page.locator("#bk-checkin").fill(day);
  await page.locator("#bk-guests").fill("120");
  await fillGuest(page, eventName);
  await page.locator(".adm-segmented label", { hasText: "Pending" }).click();
  const eventBody = await submitAndCapture(page);

  expect(Object.keys(eventBody).sort()).toEqual(
    ["name", "mobile", "email", "city", "roomType", "checkin", "guests", "specialRequests", "bookingStatus"].sort(),
  );
  expect(eventBody).toMatchObject({
    roomType: "Banquet hall",
    checkin: day,
    guests: 120,
    bookingStatus: "pending",
  });
  expect(saved(eventName)).toMatchObject({
    roomType: "Banquet hall",
    checkin: day,
    checkout: "",
    guests: 120,
    roomsRequested: 0,
    bookingStatus: "pending",
    source: "staff",
    city: "Varanasi",
    specialRequests: "Late arrival",
  });
  expect(saved(eventName)).not.toHaveProperty("roomId", expect.stringMatching(/.+/));
});

test("keyboard focus on a type card is never hidden under the sticky summary", async ({ page }) => {
  await openNewBooking(page);
  const body = page.locator(".adm-drawer-body");
  const summary = page.locator(".adm-booking-summary");
  const firstCard = page.locator("label.adm-type-card").first();
  // Scroll until the card is half hidden above the view, so focusing it scrolls it the shortest way (to the edge).
  await firstCard.evaluate(card => {
    const scroller = card.closest(".adm-drawer-body")!;
    const offset = card.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += offset + 20;
  });
  await firstCard.locator("input").focus();
  await expect(firstCard.locator("input")).toBeFocused();
  const summaryBox = (await summary.boundingBox())!;
  const cardBox = (await firstCard.boundingBox())!;
  expect(cardBox.y).toBeGreaterThanOrEqual(summaryBox.y + summaryBox.height);
});
