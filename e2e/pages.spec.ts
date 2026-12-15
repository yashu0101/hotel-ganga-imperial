import { expect, test, type Page } from "@playwright/test";

for (const [path, title] of [
  ["/rooms", "Rooms and suites in Sarnath"],
  ["/dining", "Triveni Multi-Cuisine Restaurant"],
  ["/banquet", "Weddings and banquets in Sarnath, Varanasi"],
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

const decode = (text: string) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

test("every page's title and description fit in a search result", async ({ request }) => {
  for (const path of [
    "/",
    "/rooms",
    "/rooms/deluxe-room",
    "/rooms/family-room",
    "/dining",
    "/banquet",
    "/banquet/halls/trisul",
    "/banquet/halls/trang",
    "/banquet/packages",
    "/contact",
    "/guest-information",
    "/privacy",
    "/track",
    "/book",
  ]) {
    const html = await (await request.get(path)).text();
    const title = decode(html.match(/<title>([^<]*)<\/title>/)![1]);
    const description = decode(html.match(/<meta name="description" content="([^"]*)"/)![1]);
    expect(title.length, `${path} title: ${title}`).toBeLessThanOrEqual(60);
    expect(description.length, `${path} description: ${description}`).toBeGreaterThanOrEqual(70);
    expect(description.length, `${path} description: ${description}`).toBeLessThanOrEqual(160);
  }
});

test("a guest's visit stores nothing in the browser until they choose a theme", async ({ page }) => {
  // The privacy notice says the theme choice is the only thing kept in the browser.
  for (const path of ["/", "/rooms", "/book"]) await page.goto(path, { waitUntil: "networkidle" });
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await page
    .getByRole("button", { name: /Use (dark|light) theme/ })
    .first()
    .click();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(["theme"]);
});

test("the footer promises a reply, not a confirmation", async ({ page }) => {
  await page.goto("/rooms");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("the hotel replies with availability and a price");
  await expect(footer).not.toContainText("confirm the details");
});

test("guest pages don't download the staff dashboard's translations", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on("response", response => {
    if (response.request().resourceType() === "script") scripts.push(response.text().catch(() => ""));
  });
  for (const path of ["/", "/book"]) await page.goto(path, { waitUntil: "networkidle" });
  const loaded = await Promise.all(scripts);
  expect(loaded.length).toBeGreaterThan(0);
  expect(loaded.filter(text => text.includes("Add booking on this day"))).toHaveLength(0);
});

test("the home page leads with its rooms and prices and ends with where the hotel is, from approved data", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A warmer welcome in Sarnath.");
  // The lowest approved rate (Deluxe, ₹4,000). A sample rate would never be quoted; no room has one now.
  await expect(page.locator(".hero-lede")).toContainText("Four room types from ₹4,000 a night + 5% GST");
  // The hotel's travel partner, straight after the hero (the hotel's notes, 14 December 2026), linked to its own site.
  const partner = page.getByRole("complementary", { name: "Our travel partner" });
  await expect(partner).toContainText("Atlas Tour & Travels");
  await expect(partner).toContainText("founded in 1983");
  const atlas = partner.getByRole("link", { name: "Atlas Tour & Travels (opens in a new tab)", exact: true });
  await expect(atlas).toHaveAttribute("href", "https://atlastravelvns.com");
  await expect(atlas).toHaveAttribute("target", "_blank");
  // Not noreferrer: Atlas's visitor stats can show that people came from the hotel.
  await expect(atlas).toHaveAttribute("rel", "noopener");
  await expect(partner.getByRole("link")).toHaveCount(1);
  const top = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  const heroBottom = await page
    .locator('section[aria-labelledby="hero-title"]')
    .evaluate(el => el.getBoundingClientRect().bottom + window.scrollY);
  expect(await partner.evaluate(top)).toBeGreaterThanOrEqual(heroBottom - 1);
  // Where the hotel is: the last section, after the FAQ and just before the footer.
  const location = page.locator("#location");
  expect(await partner.evaluate(top)).toBeLessThan(await location.evaluate(top));
  expect(await page.locator('section[aria-labelledby="faq-heading"]').evaluate(top)).toBeLessThan(
    await location.evaluate(top),
  );
  await expect(page.locator("main > section").last()).toHaveAttribute("id", "location");
  await expect(page.getByRole("heading", { name: "Four ways to stay" })).toBeVisible();
  await expect(page.getByRole("link", { name: "a UNESCO World Heritage Site" })).toHaveAttribute(
    "href",
    "https://whc.unesco.org/en/decisions/9171",
  );
  await expect(page.getByText("Approximate distances by road")).toBeVisible();
  // No invented policy about who may use the facilities (banquet guests aren't hotel guests).
  await expect(page.getByText("Ask the hotel about opening times when you plan your stay.")).toBeVisible();
  await expect(page.getByText("Everything here is for hotel guests")).toHaveCount(0);
  // Sections with nothing approved to show are left out rather than shown empty: no offer is switched on in the
  // seeded data. The gallery shows the hotel's own photos, none of them representative.
  await expect(page.getByRole("heading", { name: "Current offers" })).toHaveCount(0);
  await expect(page.locator("#gallery img")).toHaveCount(9);
  await expect(page.locator("#gallery")).not.toContainText("Representative photo");
});

test("the dates bar opens the request form with the dates and guests filled in", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("form", { name: "Your dates" });
  await bar.getByLabel("Guests").selectOption("3");
  await bar.getByRole("button", { name: "See rates" }).click();
  await expect(page).toHaveURL(/\/book\?checkin=&checkout=&guests=3$/);
});

test("room cards show each room's inclusions and its one rate, with the hotel's own photos", async ({ page }) => {
  await page.goto("/rooms");
  const deluxe = page.getByRole("article", { name: "Deluxe Room" });
  await expect(deluxe.getByRole("listitem").filter({ hasText: "Complimentary breakfast" })).toBeVisible();
  // Its six inclusions all fit on the card (the mini-bar went on 14 December), so there is no "+1 more" link.
  await expect(deluxe.getByRole("listitem").filter({ hasText: "City view" })).toBeVisible();
  await expect(deluxe.getByRole("link", { name: /more/ })).toHaveCount(0);
  await expect(deluxe.locator(".room-rate")).toContainText("₹4,000");
  await expect(deluxe.locator(".room-rate")).toContainText("per night + 5% GST");
  await expect(deluxe.locator(".room-rate")).not.toContainText(/single|double/);
  await expect(page.getByText("Representative photo")).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Family Room" }).getByText("Sample rate")).toHaveCount(0);
  await expect(
    page.getByRole("article", { name: "Suite" }).getByRole("listitem").filter({ hasText: "Butler service" }),
  ).toBeVisible();
  // No room has an approved size, bed or occupancy yet, so there is nothing to compare beyond the rate.
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("a room page has its facts, inclusions and other rooms, and no unapproved facts", async ({ page }) => {
  await page.goto("/rooms/premium-room");
  await expect(page).toHaveTitle("Premium Room in Sarnath, Varanasi | Hotel Ganga Imperial");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Rooms");
  await expect(page.getByRole("heading", { name: "In the room" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Room facts" })).toHaveCount(0);
  // The Premium Room has its own photo, never the Deluxe Room's.
  await expect(page.locator(".room-detail-photo img")).toHaveAttribute("src", /room-premium/);
  await expect(page.getByRole("heading", { name: "Other rooms" })).toBeVisible();
  await expect(
    page.getByRole("article", { name: "Deluxe Room" }).getByRole("link", { name: /Room details/ }),
  ).toHaveAttribute("href", "/rooms/deluxe-room");
  // Its address while it was called the Superior Room still leads here.
  await page.goto("/rooms/superior-room");
  await expect(page).toHaveURL(/\/rooms\/premium-room$/);
});

test("dining labels sample prices and shows the opening hours", async ({ page }) => {
  await page.goto("/dining");
  await expect(page.getByRole("heading", { name: "Menu and prices" })).toBeVisible();
  const breakfast = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Breakfast Buffet" }) });
  await expect(breakfast.getByText("Sample price")).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: "Triveni restaurant" }).first()).toBeVisible();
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

test("the menu's Services link lands on its section, below the sticky navbar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/rooms");
  const menu = page.getByRole("banner").getByRole("navigation", { name: "Main" });
  const below = async (heading: ReturnType<Page["getByRole"]>) => {
    const bar = (await page.getByRole("banner").boundingBox())!;
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  };

  await menu.getByRole("link", { name: "Services" }).click();
  await expect(page).toHaveURL(/\/#services$/);
  const services = page.getByRole("heading", { level: 2, name: "Services" });
  await expect(services).toBeInViewport();
  await below(services);
});

test("a room address that doesn't exist is a 404 with its own title, not a placeholder room's", async ({ page }) => {
  for (const path of ["/rooms/no-such-room", "/no-such-page"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page).toHaveTitle("Page not found | Hotel Ganga Imperial");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});
