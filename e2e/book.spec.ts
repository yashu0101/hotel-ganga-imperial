import { expect, test, type Page } from "@playwright/test";
import { hotelDate, skipWelcome, uniqueGuest } from "./helpers";

/** Counts reservation requests the page sends, so a test can show that nothing was sent. */
function countBookRequests(page: Page) {
  const sent: string[] = [];
  page.on("request", r => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/book") sent.push(r.url());
  });
  return sent;
}

async function openForm(page: Page) {
  await skipWelcome(page);
  await page.goto("/book");
  await expect(page.getByRole("heading", { level: 1, name: "Plan your stay" })).toBeVisible();
  // The submit button is enabled once the latest rooms and packages have loaded.
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
}

async function fillValidRoomRequest(page: Page, name: string) {
  await page.getByLabel("Check-in").fill(hotelDate(60));
  await page.getByLabel("Check-out").fill(hotelDate(62));
  await page.getByLabel("Guests in your party", { exact: true }).fill("3");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill("+91 98765 43210");
}

test("a guest sends a room request and gets a pending receipt with a reference", async ({ page }) => {
  await openForm(page);
  const name = uniqueGuest("E2E Guest");
  await fillValidRoomRequest(page, name);
  await expect(page.getByRole("complementary", { name: "Your request" })).toContainText("2 nights");
  await page.getByRole("button", { name: "Send reservation request" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Thank you. We have your request." })).toBeVisible();
  const receipt = page.getByRole("status").filter({ hasText: "Your plans, received." });
  await expect(receipt).toContainText(/Reference [0-9A-F]{8}/);
  await expect(receipt).toContainText("PENDING HOTEL CONFIRMATION");
  await expect(receipt).toContainText(name);
  await expect(receipt).toContainText("(2 nights)");
  await expect(receipt).toContainText("Your reservation is not confirmed yet.");

  // Never claims the stay is confirmed: every "confirmed" on the page is "not confirmed".
  const text = await page.locator("main").innerText();
  const confirmed = text.match(/\b\w+\s+confirmed\b/gi) ?? [];
  expect(
    confirmed.every(m => /^not\s/i.test(m)),
    confirmed.join(", "),
  ).toBe(true);
  expect(text).not.toMatch(/\b(booking|reservation|stay) (is|has been) confirmed\b/i);
});

test("the estimate charges the single or double rate by how many guests share each room", async ({ page }) => {
  await skipWelcome(page);
  // An old link: the Premium Room is now the Superior Room.
  await page.goto("/book?room=premium-room");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(page.getByRole("radio", { name: /Superior Room/ })).toBeChecked();
  await expect(page.locator(".room-choices")).toContainText("₹6,000 single · ₹6,500 double");
  await page.getByLabel("Check-in").fill(hotelDate(60));
  await page.getByLabel("Check-out").fill(hotelDate(63));
  const estimate = page.getByRole("complementary", { name: "Your request" }).locator(".slip-estimate");
  const guests = page.getByLabel("Guests in your party", { exact: true });

  await expect(estimate).toContainText("₹6,500 double × 1 × 3 nights"); // 1 room, 2 guests
  await guests.fill("1");
  await expect(estimate).toContainText("₹6,000 single × 1 × 3 nights");
  await page.getByLabel("Rooms", { exact: true }).fill("2");
  await guests.fill("3");
  await expect(estimate).toContainText("(1 single × ₹6,000 + 1 double × ₹6,500) × 3 nights");
  await expect(estimate).toContainText("₹37,500");
  // A room with one rate is charged it whatever the party size.
  await page.getByRole("radio", { name: /Family Room/ }).check();
  await expect(estimate).toContainText("₹5,500 × 2 × 3 nights");
});

test("submitting with missing details shows validation errors and sends nothing", async ({ page }) => {
  const sent = countBookRequests(page);
  await openForm(page);

  // Nothing filled in: the browser blocks the form and marks the first required field.
  await page.getByRole("button", { name: "Send reservation request" }).click();
  const checkin = page.getByLabel("Check-in");
  await expect(checkin).toBeFocused();
  expect(await checkin.evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
  expect(await page.getByLabel("Full name").evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);

  // Dates and name filled, but the phone number is not a real one: the form's own check explains the problem.
  await page.getByLabel("Check-in").fill(hotelDate(60));
  await page.getByLabel("Check-out").fill(hotelDate(62));
  await page.getByLabel("Full name").fill(uniqueGuest("E2E Invalid"));
  await page.getByLabel("Phone number").fill("12");
  await page.getByRole("button", { name: "Send reservation request" }).click();
  const phone = page.getByLabel("Phone number");
  await expect(phone).toHaveAttribute("aria-invalid", "true");
  await expect(phone).toBeFocused();
  await expect(phone).toHaveAccessibleDescription(/10 to 15 digits/);

  // Check-out on the day of check-in: the browser's own check stops it on the check-out field.
  await phone.fill("+91 98765 43210");
  await page.getByLabel("Check-out").fill(hotelDate(60));
  await page.getByRole("button", { name: "Send reservation request" }).click();
  const checkout = page.getByLabel("Check-out");
  expect(await checkout.evaluate((el: HTMLInputElement) => el.validity.rangeUnderflow)).toBe(true);
  await expect(checkout).toBeFocused();

  await expect(page.getByRole("heading", { name: "Thank you. We have your request." })).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("an invalid offer code is reported on the offer code field and the request is not sent", async ({ page }) => {
  await openForm(page);
  await fillValidRoomRequest(page, uniqueGuest("E2E Coupon"));
  const code = page.getByLabel("Offer code");
  await code.fill("NOSUCHCODE123");
  await page.getByRole("button", { name: "Send reservation request" }).click();

  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(code).toHaveAccessibleDescription(/not valid or has expired/);
  await expect(code).toBeFocused();
  await expect(page.getByRole("heading", { name: "Thank you. We have your request." })).toHaveCount(0);

  // Editing the code clears the error.
  await code.fill("");
  await expect(code).not.toHaveAttribute("aria-invalid", "true");
});

test("email without a dot is flagged on the field", async ({ page }) => {
  const sent = countBookRequests(page);
  await openForm(page);
  await fillValidRoomRequest(page, uniqueGuest("E2E Email"));
  await page.locator("#email").fill("a@b");
  await page.getByRole("button", { name: "Send reservation request" }).click();

  const email = page.locator("#email");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription(/Enter a valid email address/);
  await expect(page.getByText("Enter a valid email address").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Thank you. We have your request." })).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("a name of only spaces is flagged on the field", async ({ page }) => {
  const sent = countBookRequests(page);
  await openForm(page);
  await fillValidRoomRequest(page, "   ");
  await page.getByRole("button", { name: "Send reservation request" }).click();

  const name = page.locator("#name");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription(/Enter your full name\./);
  expect(sent).toEqual([]);
});

test("check-out cannot be the arrival day", async ({ page }) => {
  await openForm(page);
  await page.locator("#arrival").fill(hotelDate(60));
  await expect(page.locator("#departure")).toHaveAttribute("min", hotelDate(61));

  await skipWelcome(page);
  await page.goto("/book?type=banquet");
  await expect(page.getByRole("heading", { level: 1, name: "Plan your celebration" })).toBeVisible();
  await page.locator("#arrival").fill(hotelDate(60));
  await expect(page.locator("#departure")).toHaveAttribute("min", hotelDate(61));
});

test("an invalid offer code is shown once", async ({ page }) => {
  await openForm(page);
  await fillValidRoomRequest(page, uniqueGuest("E2E Once"));
  await page.getByLabel("Offer code").fill("NOPE");
  await page.getByRole("button", { name: "Send reservation request" }).click();

  const code = page.getByLabel("Offer code");
  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/not valid or has expired/)).toHaveCount(1);
  await expect(page.getByRole("complementary", { name: "Your request" })).not.toContainText("offer code");

  // Changing a date clears the code error.
  await page.locator("#arrival").fill(hotelDate(61));
  await expect(code).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/not valid or has expired/)).toHaveCount(0);
});

test("banquet link opens the celebration form before scripts run", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/book?type=banquet");
  await expect(page.getByRole("heading", { level: 1, name: "Plan your celebration" })).toBeVisible();
  await expect(page.getByRole("button", { name: /A celebration/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('input[name="packageChoice"][value="Banquet hall"]')).toBeChecked();
  await context.close();
});

test("dining request is sent", async ({ page }) => {
  await skipWelcome(page);
  await page.goto("/book?type=dining");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(page.getByText("A table or a group meal (up to 20 guests)")).toBeVisible();
  await page.locator("#arrival").fill(hotelDate(60));
  await page.locator("#name").fill(uniqueGuest("E2E Dining"));
  await page.locator("#mobile").fill("+91 98765 43210");
  await page.getByRole("button", { name: "Send reservation request" }).click();
  const receipt = page.getByRole("status").filter({ hasText: "Your plans, received." });
  await expect(receipt).toContainText("Dining");
});

test("package link pre-selects the package and sends", async ({ page }) => {
  await skipWelcome(page);
  await page.goto("/book?type=banquet&package=Banquet%20-%20Gold%20Package");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(page.locator('input[name="packageChoice"][value="Banquet - Gold Package"]')).toBeChecked();
  await page.locator("#arrival").fill(hotelDate(60));
  await page.locator("#name").fill(uniqueGuest("E2E Gold"));
  await page.locator("#mobile").fill("+91 98765 43210");
  await page.getByRole("button", { name: "Send reservation request" }).click();
  const receipt = page.getByRole("status").filter({ hasText: "Your plans, received." });
  await expect(receipt).toContainText("Gold");
});

test("the estimate says it assumes two guests per room when the party is larger", async ({ page }) => {
  await openForm(page);
  await page.getByLabel("Guests in your party", { exact: true }).fill("5");
  await expect(page.getByRole("complementary", { name: "Your request" })).toContainText(
    "This estimate assumes up to two guests per room.",
  );
});
