import { expect, test } from "@playwright/test";

for (const [path, title] of [
  ["/rooms", "Rooms and suites in Sarnath"],
  ["/dining", "Re-Treat restaurant and bar"],
  ["/celebrations", "Weddings and banquets in Sarnath, Varanasi"],
  ["/guest-information", "Policies and FAQs"],
  ["/contact", "Contact and directions"],
  ["/privacy", "Privacy notice"],
  ["/track", "Track your request"],
]) {
  test(`${path} renders with its heading`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  });
}

test("the home page leads with where the hotel is, its rooms and prices, from approved data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A warmer welcome in Sarnath.");
  // The lowest approved single rate (Deluxe, ₹5,000): the Family Room's sample rate is never quoted.
  await expect(page.locator(".hero-lede")).toContainText("Four room types from ₹5,000 a night + GST");
  await expect(page.getByRole("heading", { name: "Four ways to stay" })).toBeVisible();
  await expect(page.getByRole("link", { name: "a UNESCO World Heritage Site" })).toHaveAttribute(
    "href",
    "https://whc.unesco.org/en/decisions/9171",
  );
  await expect(page.getByText("Approximate distances by road")).toBeVisible();
  // Sections with nothing approved to show are left out rather than shown empty: no offer is switched on in the
  // seeded data, and there are too few real photos for a gallery.
  await expect(page.getByRole("heading", { name: "Current offers" })).toHaveCount(0);
  await expect(page.locator("#gallery")).toHaveCount(0);
});

test("the dates bar opens the request form with the dates and guests filled in", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("form", { name: "Your dates" });
  await bar.getByLabel("Guests").selectOption("3");
  await bar.getByRole("button", { name: "See rates" }).click();
  await expect(page).toHaveURL(/\/book\?checkin=&checkout=&guests=3$/);
});

test("room cards show each room's inclusions and two-line rates, and sample content is labelled", async ({ page }) => {
  await page.goto("/rooms");
  const deluxe = page.getByRole("article", { name: "Deluxe Room" });
  await expect(deluxe.getByRole("listitem").filter({ hasText: "Complimentary breakfast" })).toBeVisible();
  await expect(deluxe.getByRole("link", { name: /\+1 more/ })).toHaveAttribute("href", "/rooms/deluxe-room#included");
  await expect(deluxe.locator(".room-rate")).toContainText("₹5,000 single");
  await expect(deluxe.locator(".room-rate")).toContainText("₹5,500 double");
  await expect(deluxe.locator(".room-rate")).toContainText("per night + GST");
  await expect(deluxe.getByText("Representative photo")).toBeVisible();
  await expect(page.getByRole("article", { name: "Family Room" }).getByText("Sample rate")).toBeVisible();
  await expect(
    page.getByRole("article", { name: "Suite" }).getByRole("listitem").filter({ hasText: "Butler service" }),
  ).toBeVisible();
  // No room has an approved size, bed or occupancy yet, so there is nothing to compare beyond the rate.
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("a room page has its facts, inclusions and other rooms, and no unapproved facts", async ({ page }) => {
  await page.goto("/rooms/superior-room");
  await expect(page).toHaveTitle("Superior Room in Sarnath, Varanasi | Hotel Ganga Imperial");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Rooms");
  await expect(page.getByRole("heading", { name: "In the room" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Room facts" })).toHaveCount(0);
  // The Superior Room has its own photo, never the Deluxe Room's.
  await expect(page.locator(".room-detail-photo img")).toHaveAttribute("src", /image-52/);
  await expect(page.getByRole("heading", { name: "Other rooms" })).toBeVisible();
  await expect(
    page.getByRole("article", { name: "Deluxe Room" }).getByRole("link", { name: /Room details/ }),
  ).toHaveAttribute("href", "/rooms/deluxe-room");
});

test("dining labels sample prices and shows the opening hours", async ({ page }) => {
  await page.goto("/dining");
  await expect(page.getByRole("heading", { name: "Menu and prices" })).toBeVisible();
  const breakfast = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Breakfast Buffet" }) });
  await expect(breakfast.getByText("Sample price")).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: "Re-Treat restaurant" }).first()).toBeVisible();
});

test("contact lists each number as its own call link, and the WhatsApp number says so", async ({ page }) => {
  await page.goto("/contact");
  const lines = page.locator(".contact-lines");
  for (const [shown, href] of [
    ["+91 96218 50293", "tel:+919621850293"],
    ["+91 96218 50294", "tel:+919621850294"],
    ["+91 96218 50292", "tel:+919621850292"],
  ])
    await expect(lines.getByRole("link", { name: shown })).toHaveAttribute("href", href);
  await expect(lines.getByRole("listitem").filter({ hasText: "+91 96218 50293" })).toContainText("Calls and WhatsApp");
  await expect(lines.getByRole("listitem").filter({ hasText: "+91 96218 50294" })).not.toContainText("WhatsApp");
});

test("the privacy notice only mentions the theme choice as stored in the browser", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByText("If you choose a light or dark theme")).toBeVisible();
  await expect(page.getByText(/welcome animation/)).toHaveCount(0);
});
