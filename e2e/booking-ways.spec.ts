import { expect, test, type Page } from "@playwright/test";

test("the menu opens the Banquet and Dining pages", async ({ page }) => {
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Main" });

  // Banquet opens a dropdown; its overview card leads to the page.
  await menu.getByRole("button", { name: "Banquet" }).click();
  await menu.getByRole("link", { name: /^Banquet Halls for/ }).click();
  await expect(page).toHaveURL(/\/banquet$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Weddings and banquets in Sarnath, Varanasi" }),
  ).toBeVisible();

  await menu.getByRole("link", { name: "Dining" }).click();
  await expect(page).toHaveURL(/\/dining$/);
  await expect(page.getByRole("heading", { level: 1, name: "Triveni Multi-Cuisine Restaurant" })).toBeVisible();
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

test("the Banquet page shows every way to book a banquet", async ({ page }) => {
  await page.goto("/banquet");
  await checkBookingWays(page, "Enquire about your event", {
    label: "Plan your banquet",
    href: "/book?type=banquet",
  });
});

test("Dining shows every way to book a table", async ({ page }) => {
  await page.goto("/dining");
  await checkBookingWays(page, "Request a table", { label: "Plan a meal with us", href: "/book?type=dining" });
});

test("on a hall's page the header button asks about that hall", async ({ page }) => {
  await page.goto("/banquet/halls/trisul");
  await expect(page.getByRole("banner").getByRole("link", { name: "Enquire about this hall" })).toHaveAttribute(
    "href",
    "/book?type=banquet&hall=trisul",
  );
});
