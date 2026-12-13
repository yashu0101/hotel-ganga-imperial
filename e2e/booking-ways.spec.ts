import { expect, test, type Page } from "@playwright/test";
import { skipWelcome } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
});

test("the home menu opens the Celebrations and Dining pages instead of scrolling", async ({ page }) => {
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Main" });

  await menu.getByRole("link", { name: /Celebrate/ }).click();
  await expect(page).toHaveURL(/\/celebrations$/);
  await expect(page.getByRole("heading", { level: 1, name: "Celebrations & banquet halls" })).toBeVisible();

  await page.goto("/");
  await menu.getByRole("link", { name: /Dining/ }).click();
  await expect(page).toHaveURL(/\/dining$/);
  await expect(page.getByRole("heading", { level: 1, name: "Dining & menu" })).toBeVisible();

  // The sections without their own page still scroll.
  await page.goto("/");
  await expect(menu.getByRole("link", { name: /About/ })).toHaveAttribute("href", "#about");
});

/** The booking section: the request form, the front desk's phone and WhatsApp, and email. */
async function checkBookingWays(page: Page, heading: string, request: { label: string; href: string }) {
  const ways = page.getByRole("region", { name: heading });
  await expect(ways.getByRole("link", { name: request.label })).toHaveAttribute("href", request.href);
  await expect(ways.getByRole("link", { name: "Call +91 96218 50293" })).toHaveAttribute("href", "tel:+919621850293");
  await expect(ways.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/919621850293\?text=/,
  );
  await expect(ways.getByRole("link", { name: "reservation.hgi1@gmail.com" })).toHaveAttribute(
    "href",
    "mailto:reservation.hgi1@gmail.com",
  );
  // The header's reservation button opens the same form.
  await expect(page.getByRole("banner").getByRole("link", { name: request.label })).toHaveAttribute(
    "href",
    request.href,
  );
  // "Prefer to call or WhatsApp?" near the top jumps to this section.
  await page.getByRole("link", { name: "Prefer to call or WhatsApp?" }).click();
  await expect(page).toHaveURL(/#book$/);
}

test("Celebrations shows every way to book a celebration", async ({ page }) => {
  await page.goto("/celebrations");
  await checkBookingWays(page, "Book your celebration", {
    label: "Plan your celebration",
    href: "/book?type=banquet",
  });
});

test("Dining shows every way to book a table", async ({ page }) => {
  await page.goto("/dining");
  await checkBookingWays(page, "Book a table", { label: "Plan a meal with us", href: "/book?type=dining" });
});

test("on a hall's page the header button asks about that hall", async ({ page }) => {
  await page.goto("/celebrations/halls/fourth-floor-hall");
  await expect(page.getByRole("banner").getByRole("link", { name: "Enquire about this hall" })).toHaveAttribute(
    "href",
    "/book?type=banquet&hall=fourth-floor-hall",
  );
});
