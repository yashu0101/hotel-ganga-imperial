import { expect, test, type Page } from "@playwright/test";
import { hotelDate, uniqueGuest } from "./helpers";

// The limiter allows one address 8 guest requests in ten minutes, keyed on the address the hosting proxy reports
// (X-Forwarded-For). This file sends six; giving it its own documentation-range address leaves the default
// address's allowance to the other specs.
test.use({ extraHTTPHeaders: { "x-forwarded-for": "203.0.113.10" } });

/** Counts reservation requests the page sends, so a test can show that nothing was sent. */
function countBookRequests(page: Page) {
  const sent: string[] = [];
  page.on("request", r => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/book") sent.push(r.url());
  });
  return sent;
}

async function openForm(page: Page) {
  await page.goto("/book");
  await expect(page.getByRole("heading", { level: 1, name: "Plan your stay" })).toBeVisible();
  // The submit button is enabled once the latest rooms and packages have loaded.
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
}

/** The offer code field is folded away unless a link brought a code. */
async function offerCode(page: Page) {
  await page.getByText("Have an offer code?").click();
  return page.getByLabel("Offer code");
}

const RECEIVED = "Request received, not yet confirmed";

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

  await expect(page.getByRole("heading", { level: 1, name: RECEIVED })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: RECEIVED })).toBeFocused();
  const receipt = page.getByRole("main");
  await expect(receipt).toContainText(/Your reference [0-9A-F]{8}/);
  await expect(receipt).toContainText("Nothing has been charged and no room is held yet.");
  await expect(receipt).toContainText(name);
  await expect(receipt).toContainText("Any room type");
  await expect(receipt).toContainText("(2 nights)");
  // No email given, so there is nothing to track the request with online.
  await expect(page.getByRole("link", { name: "Track your request" })).toHaveCount(0);

  // Never claims the stay is confirmed: every "confirmed" on the page is "not (yet) confirmed".
  const text = await page.locator("main").innerText();
  const confirmed = [...text.matchAll(/(?:\S+\s+)?\S+\s+confirmed\b/gi)].map(m => m[0]);
  expect(
    confirmed.every(m => /\bnot\s+(yet\s+)?confirmed/i.test(m)),
    confirmed.join(", "),
  ).toBe(true);
  expect(text).not.toMatch(/\b(booking|reservation|stay) (is|has been) confirmed\b/i);
});

test("a room's one rate is charged whatever the party size", async ({ page }) => {
  // An old link: the Superior Room is the Premium Room again.
  await page.goto("/book?room=superior-room");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(page.getByRole("radio", { name: /Premium Room/ })).toBeChecked();
  await expect(page.locator(".room-choices")).toContainText("₹5,000");
  await page.getByLabel("Check-in").fill(hotelDate(60));
  await page.getByLabel("Check-out").fill(hotelDate(63));
  const estimate = page.getByRole("complementary", { name: "Your request" }).locator(".slip-estimate");
  const guests = page.getByLabel("Guests in your party", { exact: true });

  await expect(estimate).toContainText("₹5,000 × 1 × 3 nights"); // 1 room, 2 guests
  await guests.fill("1");
  await expect(estimate).toContainText("₹5,000 × 1 × 3 nights");
  await page.getByLabel("Rooms", { exact: true }).fill("2");
  await guests.fill("3");
  await expect(estimate).toContainText("₹5,000 × 2 × 3 nights");
  // The room charge and "+ GST": the hotel asked for no GST rate or GST amount on the site.
  await expect(estimate).toContainText("₹30,000 + GST");
  await expect(estimate).not.toContainText("%");
  await expect(estimate).not.toContainText("₹31,500");
  await expect(estimate).toContainText("An estimate for your stay.");
  await page.getByRole("radio", { name: /Family Room/ }).check();
  await expect(estimate).toContainText("₹6,000 × 2 × 3 nights");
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

  await expect(page.getByRole("heading", { name: RECEIVED })).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("an invalid offer code is reported on the offer code field and the request is not sent", async ({ page }) => {
  await openForm(page);
  await fillValidRoomRequest(page, uniqueGuest("E2E Coupon"));
  const code = await offerCode(page);
  await code.fill("NOSUCHCODE123");
  await page.getByRole("button", { name: "Send reservation request" }).click();

  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(code).toHaveAccessibleDescription(/not valid or has expired/);
  await expect(code).toBeFocused();
  await expect(page.getByRole("heading", { name: RECEIVED })).toHaveCount(0);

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
  await expect(page.getByRole("heading", { name: RECEIVED })).toHaveCount(0);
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

  await page.goto("/book?type=banquet");
  await expect(page.getByRole("heading", { level: 1, name: "Plan your banquet" })).toBeVisible();
  await page.locator("#arrival").fill(hotelDate(60));
  await expect(page.locator("#departure")).toHaveAttribute("min", hotelDate(61));
});

test("an invalid offer code is shown once", async ({ page }) => {
  await openForm(page);
  await fillValidRoomRequest(page, uniqueGuest("E2E Once"));
  await (await offerCode(page)).fill("NOPE");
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

test("banquet link opens the banquet form before scripts run", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/book?type=banquet");
  await expect(page.getByRole("heading", { level: 1, name: "Plan your banquet" })).toBeVisible();
  await expect(page.getByRole("button", { name: /A banquet/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('input[name="packageChoice"][value="Banquet hall"]')).toBeChecked();
  await context.close();
});

test("dining request is sent", async ({ page }) => {
  await page.goto("/book?type=dining");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(page.getByText("A table or a group meal (up to 20 guests)")).toBeVisible();
  // A meal is on one day: one "Date", no end date.
  await expect(page.getByLabel("Date", { exact: true })).toBeVisible();
  await expect(page.locator("#departure")).toHaveCount(0);
  await page.locator("#arrival").fill(hotelDate(60));
  await page.locator("#name").fill(uniqueGuest("E2E Dining"));
  await page.locator("#mobile").fill("+91 98765 43210");
  await page.getByRole("button", { name: "Send reservation request" }).click();
  await expect(page.getByRole("heading", { level: 1, name: RECEIVED })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Dining");
});

test("package link pre-selects the package and sends", async ({ page }) => {
  await page.goto("/book?type=banquet&package=Banquet%20-%20Gold%20Package");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(page.locator('input[name="packageChoice"][value="Banquet - Gold Package"]')).toBeChecked();
  await page.locator("#arrival").fill(hotelDate(60));
  await page.locator("#name").fill(uniqueGuest("E2E Gold"));
  await page.locator("#mobile").fill("+91 98765 43210");
  await page.getByRole("button", { name: "Send reservation request" }).click();
  await expect(page.getByRole("heading", { level: 1, name: RECEIVED })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Gold");
});

test("the estimate says it assumes two guests per room when the party is larger", async ({ page }) => {
  await openForm(page);
  await page.getByRole("radio", { name: /Deluxe Room/ }).check();
  await page.getByLabel("Guests in your party", { exact: true }).fill("5");
  await expect(page.getByRole("complementary", { name: "Your request" })).toContainText(
    "This estimate assumes up to two guests per room.",
  );
});

test("room photos are the hotel's own, and a representative hall photo is still labelled", async ({ page }) => {
  await page.goto("/book?room=family-room");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  const slip = page.getByRole("complementary", { name: "Your request" });
  await expect(slip.locator(".slip-photo img")).toHaveAttribute("src", /room-family/);
  await expect(slip.locator(".slip-photo")).not.toContainText(/Representative photo|Room illustration/);
  await expect(page.getByText("Room pictures are representative.")).toHaveCount(0);

  await page.goto("/book?type=banquet&hall=trisul");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(slip.locator(".slip-photo")).toContainText("Representative photo");
});

test("the home dates bar's link fills in the dates and party, and the hotel suggests the room", async ({ page }) => {
  await page.goto(`/book?checkin=${hotelDate(60)}&checkout=${hotelDate(62)}&guests=3`);
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(page.getByLabel("Check-in")).toHaveValue(hotelDate(60));
  await expect(page.getByLabel("Check-out")).toHaveValue(hotelDate(62));
  await expect(page.getByLabel("Guests in your party", { exact: true })).toHaveValue("3");
  await expect(page.getByRole("radio", { name: /Any room type/ })).toBeChecked();
  const slip = page.getByRole("complementary", { name: "Your request" });
  await expect(slip).toContainText("Any room type");
  await expect(slip).toContainText("2 nights");
  // No room chosen, so no price is suggested.
  await expect(slip.locator(".slip-estimate")).toHaveCount(0);
  // The weekdays are shown beside the dates.
  await expect(page.locator(".dates-line")).toContainText(/^\w{3}, \d{1,2} \w{3} to \w{3}, \d{1,2} \w{3}, 2 nights$/);

  // A date in the past, or a party too large for the form, is left for the guest to fill in.
  await page.goto("/book?checkin=2020-01-01&checkout=2020-01-03&guests=99");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  await expect(page.getByLabel("Check-in")).toHaveValue("");
  await expect(page.getByLabel("Guests in your party", { exact: true })).toHaveValue("2");
});

test("choosing an arrival suggests a one-night stay", async ({ page }) => {
  await openForm(page);
  await page.getByLabel("Check-in").fill(hotelDate(60));
  await expect(page.getByLabel("Check-out")).toHaveValue(hotelDate(61));
});

test("a request with an email offers to track it, using the 8-character reference", async ({ page }) => {
  await openForm(page);
  await fillValidRoomRequest(page, uniqueGuest("E2E Track"));
  await page.getByLabel(/^Email/).fill("e2e-track@example.com");
  await page.getByRole("button", { name: "Send reservation request" }).click();
  await expect(page.getByRole("heading", { level: 1, name: RECEIVED })).toBeVisible();
  const reference = (await page.locator(".receipt-ref strong").innerText()).trim();
  expect(reference).toMatch(/^[0-9A-F]{8}$/);
  await expect(page.getByRole("link", { name: "Track your request" })).toHaveAttribute(
    "href",
    "/track?ref=" + reference,
  );

  // The reference and email find the request, with the dates in words and no contact details.
  await page.getByRole("link", { name: "Track your request" }).click();
  await expect(page.getByLabel("Request reference")).toHaveValue(reference);
  await page.getByLabel("Email you gave with the request").fill("e2e-track@example.com");
  await page.getByRole("button", { name: "Check status" }).click();
  const result = page.locator(".track-result");
  await expect(result).toContainText("Request " + reference);
  await expect(result).toContainText("Received, not yet confirmed.");
  await expect(result).toContainText(/\w{3}, \d{1,2} \w{3} \d{4} to \w{3}, \d{1,2} \w{3} \d{4}/);
  await expect(result).not.toContainText("e2e-track@example.com");
});

test("on a phone, a field that takes keyboard focus behind the summary bar scrolls clear of it", async ({
  browser,
}) => {
  // WCAG 2.2 2.4.11: the sticky bar must not hide the field that has keyboard focus. (Reduced motion: the page jumps
  // instead of scrolling smoothly, so the position can be read at once.)
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`/book?checkin=${hotelDate(60)}&checkout=${hotelDate(62)}`);
  const bar = page.locator(".book-summary-bar");
  await expect(bar.getByRole("button", { name: "Send request" })).toBeEnabled();
  for (const [from, to] of [
    ["#name", "#mobile"],
    ["#mobile", "#email"],
  ]) {
    await page.locator(from).focus();
    // The guest has scrolled so the next field rests just above the screen's bottom edge, behind the bar.
    await page.evaluate(id => {
      const field = document.querySelector(id)!.getBoundingClientRect();
      window.scrollBy(0, field.bottom - (window.innerHeight - 20));
    }, to);
    await page.keyboard.press("Tab");
    await expect(page.locator(to)).toBeFocused();
    const field = (await page.locator(to).boundingBox())!;
    const barTop = (await bar.boundingBox())!.y;
    expect(field.y + field.height, `${to} ends above the bar`).toBeLessThanOrEqual(barTop + 1);
  }
  await context.close();
});

test("on a phone, a summary bar keeps the stay and the send button in reach", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`/book?checkin=${hotelDate(60)}&checkout=${hotelDate(62)}&room=deluxe-room`);
  const bar = page.locator(".book-summary-bar");
  await expect(bar.getByRole("button", { name: "Send request" })).toBeEnabled();
  await expect(bar).toContainText("2 nights, ₹8,000 + GST"); // Deluxe: ₹4,000 × 2
  // It stays on screen while the guest is still near the top of the form.
  await expect(bar).toBeInViewport();
  await context.close();
});
