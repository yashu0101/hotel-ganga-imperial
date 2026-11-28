import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { E2E_DB_FILE, E2E_PORT } from "./env";
import { hotelDate, signIn, skipWelcome, uniqueGuest } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
});

async function openNewBooking(page: Page, section: "Requests" | "Calendar" = "Requests") {
  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: new RegExp(`^${section}\\b`) })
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

const guests = (page: Page) => page.getByRole("spinbutton", { name: "Guests", exact: true });
const rooms = (page: Page) => page.getByRole("spinbutton", { name: "Number of rooms", exact: true });
const summary = (page: Page) => page.locator(".adm-booking-summary");

/**
 * Scrolls the first type card half out of view above the summary, focuses it, and checks the browser did not leave
 * it under the sticky summary.
 */
async function expectFocusClearsSummary(page: Page) {
  const firstCard = page.locator("label.adm-type-card").first();
  await firstCard.evaluate(card => {
    const scroller = card.closest(".adm-drawer-body")!;
    const offset = card.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += offset + 20;
  });
  await firstCard.locator("input").focus();
  await expect(firstCard.locator("input")).toBeFocused();
  const summaryBox = (await summary(page).boundingBox())!;
  const cardBox = (await firstCard.boundingBox())!;
  expect(cardBox.y).toBeGreaterThanOrEqual(summaryBox.y + summaryBox.height - 0.5);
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
  await expectFocusClearsSummary(page);
});

test.describe("at 1440x900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("room → event → room keeps guests within each cap", async ({ page }) => {
    await openNewBooking(page);
    await page.locator("label.adm-type-card").first().click();
    await page.locator("label.adm-type-card", { hasText: "Banquet hall" }).click();
    await expect(rooms(page)).toHaveCount(0);
    await expect(page.locator("#bk-checkout")).toHaveCount(0);
    await expect(summary(page).locator(".nights")).toHaveCount(0);

    await guests(page).fill("250");
    await guests(page).blur();
    await expect(guests(page)).toHaveValue("250");
    await expect(summary(page)).toContainText("250 guests");
    await guests(page).fill("301");
    await guests(page).blur();
    await expect(guests(page)).toHaveValue("300");
    await guests(page).fill("250");
    await guests(page).blur();

    await page.locator("label.adm-type-card").first().click();
    await expect(guests(page)).toHaveValue("20");
    await expect(summary(page)).toContainText("20 guests");
    await expect(page.locator("#bk-checkout")).toBeVisible();
    await expect(rooms(page)).toBeVisible();

    const name = uniqueGuest("E2E Cap Guest");
    await fillGuest(page, name);
    const body = await submitAndCapture(page);
    expect(body.guests).toBe(20);
    expect(saved(name).guests).toBe(20);
  });

  test("clearing a date shows its prompt, and the browser blocks saving", async ({ page }) => {
    let posts = 0;
    page.on("request", r => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/bookings") posts++;
    });
    await openNewBooking(page);
    await page.locator("#bk-checkout").fill("");
    await expect(summary(page)).toContainText("Choose check-out");
    await page.locator("#bk-checkin").fill("");
    await expect(summary(page)).toContainText("Choose a date");
    await page.getByRole("button", { name: "Add booking" }).click();
    await expect(page.getByRole("dialog", { name: "New booking" })).toBeVisible();
    expect(posts).toBe(0);
  });

  test("dining caps guests at 20", async ({ page }) => {
    await openNewBooking(page);
    await page.locator("label.adm-type-card", { hasText: "Dining enquiry" }).click();
    await guests(page).fill("25");
    await guests(page).blur();
    await expect(guests(page)).toHaveValue("20");
    await expect(summary(page)).toContainText("20 guests");
    await expect(page.locator("#bk-checkout")).toHaveCount(0);
  });

  test("steppers after out-of-range typing stay in range and never submit", async ({ page }) => {
    let posts = 0;
    page.on("request", r => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/bookings") posts++;
    });
    await openNewBooking(page);
    const button = (name: string) => page.getByRole("button", { name, exact: true });

    await rooms(page).fill("50");
    await button("Decrease: Number of rooms").click();
    await expect(rooms(page)).toHaveValue("9");
    await expect(summary(page)).toContainText("× 9");
    await rooms(page).fill("0");
    await button("Decrease: Number of rooms").click();
    await expect(rooms(page)).toHaveValue("1");
    await expect(summary(page)).toContainText("× 1");
    await rooms(page).fill("0");
    await button("Increase: Number of rooms").click();
    await expect(rooms(page)).toHaveValue("2");
    await expect(summary(page)).toContainText("× 2");

    await guests(page).fill("99");
    await button("Increase: Guests").click();
    await expect(guests(page)).toHaveValue("20");
    await expect(summary(page)).toContainText("20 guests");
    await guests(page).fill("3");
    await expect(guests(page)).toHaveValue("3");
    await expect(summary(page)).toContainText("3 guests");
    expect(posts).toBe(0);
  });

  test("keyboard, names and live region", async ({ page }) => {
    await openNewBooking(page);
    const dialog = page.getByRole("dialog", { name: "New booking" });
    const cards = page.locator("label.adm-type-card");

    await dialog.getByRole("button", { name: "Close" }).focus();
    await page.keyboard.press("Tab");
    await expect(cards.first().locator("input")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(cards.nth(1).locator("input")).toBeChecked();
    await expect(cards.nth(1).locator("input")).toBeFocused();
    expect(await cards.nth(1).evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe("none");
    // Back to the first room, so the room-only fields exist for the names below.
    await cards.first().click();

    for (let i = 0; i < 40; i++) {
      if (await page.evaluate(() => document.activeElement?.getAttribute("name") === "bk-status")) break;
      await page.keyboard.press("Tab");
    }
    await expect(page.locator('input[name="bk-status"]:focus')).toHaveCount(1);
    await page.keyboard.press("ArrowRight");
    const pending = page.locator(".adm-segmented label", { hasText: "Pending" });
    await expect(pending.locator("input")).toBeChecked();
    await expect(pending.locator("input")).toBeFocused();
    expect(await pending.locator("span").evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe("none");

    await expect(rooms(page)).toBeVisible();
    await expect(guests(page)).toBeVisible();
    for (const label of ["Number of rooms", "Guests"]) {
      await expect(dialog.getByRole("button", { name: "Decrease: " + label, exact: true })).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Increase: " + label, exact: true })).toBeVisible();
    }
    await expect(summary(page)).toHaveAttribute("aria-live", "polite");
    await expect(summary(page)).toHaveAttribute("aria-atomic", "true");
  });

  test("the panel is named in Hindi when the admin language is Hindi", async ({ page }) => {
    await signIn(page);
    await page.evaluate(() => localStorage.setItem("lang", "hi"));
    await page.reload();
    await page.evaluate(() => (location.hash = "#requests"));
    await page.getByRole("button", { name: "नई बुकिंग" }).click();
    const dialog = page.getByRole("dialog", { name: "नई बुकिंग" });
    await expect(dialog.getByRole("heading", { name: "नई बुकिंग" })).toBeVisible();
    await expect(dialog.getByLabel("बुकिंग सारांश")).toBeVisible();
    await expect(dialog.getByRole("button", { name: /^घटाएँ: / })).toHaveCount(2);
    await expect(dialog.getByRole("button", { name: /^बढ़ाएँ: / })).toHaveCount(2);
  });

  test("clean and dirty close through every close action", async ({ page }) => {
    await openNewBooking(page);
    const dialog = page.getByRole("dialog", { name: "New booking" });
    const confirm = page.locator(".adm-confirm");
    const actions: [string, () => Promise<void>][] = [
      ["close button", () => dialog.getByRole("button", { name: "Close" }).click()],
      ["Cancel", () => dialog.getByRole("button", { name: "Cancel", exact: true }).click()],
      ["Escape", () => page.keyboard.press("Escape")],
      ["backdrop", () => page.mouse.click(10, 10)],
    ];
    for (const [label, act] of actions) {
      await test.step(label + ", untouched", async () => {
        await act();
        await expect(dialog).toBeHidden();
        await expect(confirm).toHaveCount(0);
        await page.getByRole("button", { name: "New booking" }).click();
        await expect(dialog).toBeVisible();
      });
      await test.step(label + ", edited", async () => {
        await page.locator("#bk-name").fill("Someone Typed");
        await act();
        await expect(confirm.getByRole("heading", { name: "Discard your changes?" })).toBeVisible();
        await confirm.getByRole("button", { name: "Cancel" }).click();
        await expect(confirm).toHaveCount(0);
        await expect(dialog).toBeVisible();
        await expect(page.locator("#bk-name")).toHaveValue("Someone Typed");
        await act();
        await confirm.getByRole("button", { name: "Discard changes" }).click();
        await expect(dialog).toBeHidden();
        await page.getByRole("button", { name: "New booking" }).click();
        await expect(dialog).toBeVisible();
      });
    }
  });

  test("screenshots: room and event, light and dark", async ({ browser }) => {
    mkdirSync("test-results/booking-panel", { recursive: true });
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({
        baseURL: `http://localhost:${E2E_PORT}`,
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      await skipWelcome(page);
      await page.addInitScript(t => localStorage.setItem("theme", t), theme);
      await openNewBooking(page, "Calendar");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const dialog = page.getByRole("dialog", { name: "New booking" });
      const body = page.locator(".adm-drawer-body");
      // Wait for the slide-in to finish, so the panel is opaque in the picture.
      const settle = () => dialog.evaluate(d => Promise.all(d.getAnimations().map(a => a.finished)));
      const shoot = async (name: string) => {
        await settle();
        await body.evaluate(b => (b.scrollTop = 0));
        await page.screenshot({ path: `test-results/booking-panel/${name}-${theme}.png` });
        await body.evaluate(b => (b.scrollTop = b.scrollHeight));
        await page.screenshot({ path: `test-results/booking-panel/${name}-${theme}-bottom.png` });
        await body.evaluate(b => (b.scrollTop = 0));
      };
      await shoot("room");
      await page.locator("label.adm-type-card", { hasText: "Banquet hall" }).click();
      await page.locator("#bk-guests").fill("120");
      await shoot("event");
      await context.close();
    }
  });
});

test.describe("many long packages", () => {
  const longWord = "Supercalifragilisticexpialidocious".repeat(2).slice(0, 60);
  const names = Array.from({ length: 12 }, (_, i) =>
    i === 0
      ? `ZZ Panel ${longWord} package for very long names`
      : `ZZ Panel package ${i} with an extremely long descriptive name that keeps going on and on`,
  );
  const ids: string[] = [];

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ baseURL: `http://localhost:${E2E_PORT}` });
    await signIn(page);
    for (const name of names) {
      const res = await page.request.post("/api/banquet", {
        data: { name, description: "", capacity: "Up to 300 guests", price: "", includes: [], active: true },
      });
      expect(res.status(), await res.text()).toBeLessThan(300);
      ids.push(((await res.json()) as { item: { id: string } }).item.id);
    }
    await page.close();
  });

  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage({ baseURL: `http://localhost:${E2E_PORT}` });
    await signIn(page);
    for (const id of ids) await page.request.delete(`/api/banquet?id=${encodeURIComponent(id)}`);
    await page.close();
  });

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    test(`wrap without overflow at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openNewBooking(page);
      const dialog = page.getByRole("dialog", { name: "New booking" });
      // Select the package with the unbroken word, so the summary shows the long name too.
      await page.locator("label.adm-type-card", { hasText: longWord }).click();
      await expect(summary(page)).toContainText(longWord);

      // The drawer body (overflow-y:auto) absorbs horizontal overflow, so the dialog alone never reports it.
      for (const el of [dialog, page.locator(".adm-drawer-body"), summary(page)]) {
        expect(await el.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const outside = await page.evaluate(() => {
        const bad: string[] = [];
        for (const group of document.querySelectorAll(".adm-type-cards")) {
          const box = group.getBoundingClientRect();
          for (const card of group.querySelectorAll(".adm-type-card")) {
            const r = card.getBoundingClientRect();
            if (r.left < box.left - 0.5 || r.right > box.right + 0.5) bad.push(card.textContent ?? "");
          }
        }
        return bad;
      });
      expect(outside).toEqual([]);

      await page.screenshot({ path: `test-results/booking-panel/long-names-${width}.png` });
      await expectFocusClearsSummary(page);

      await page.locator(".adm-drawer-body").evaluate(b => (b.scrollTop = b.scrollHeight));
      const box = (await dialog.locator(".adm-drawer-foot").boundingBox())!;
      expect(Math.abs(box.y + box.height - height)).toBeLessThanOrEqual(1);
      const add = page.getByRole("button", { name: "Add booking" });
      await expect(add).toBeVisible();
      await expect(add).toBeEnabled();
    });
  }
});
