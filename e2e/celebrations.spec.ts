import { expect, test } from "@playwright/test";
import { hotelDate, signIn, uniqueGuest } from "./helpers";

const HALLS = [
  { name: "Fourth-floor banquet hall", slug: "fourth-floor-hall", capacity: "Up to 300 guests" },
  { name: "Lower-level banquet hall", slug: "lower-level-hall", capacity: "Up to 150 guests" },
];

test("celebrations lists both halls with their capacity and links to their pages and the packages", async ({
  page,
}) => {
  await page.goto("/celebrations");
  const halls = page.getByRole("region", { name: "Our banquet halls" });
  for (const hall of HALLS) {
    const card = halls.getByRole("article", { name: hall.name });
    await expect(card).toContainText(hall.capacity);
    await expect(card.getByRole("link", { name: "Hall details for " + hall.name })).toHaveAttribute(
      "href",
      "/celebrations/halls/" + hall.slug,
    );
    await expect(card.getByRole("link", { name: /^Enquire about this hall/ })).toHaveAttribute(
      "href",
      "/book?type=banquet&hall=" + hall.slug,
    );
  }
  await expect(page.getByRole("link", { name: "Compare all packages" })).toHaveAttribute(
    "href",
    "/celebrations/packages",
  );
  await expect(page.getByRole("heading", { name: "How a celebration request works" })).toBeVisible();
  // The halls share one sample photo: it is shown once, labelled, rather than repeated on every card.
  await expect(page.getByText("Representative photo", { exact: true })).toHaveCount(1);
});

test("a hall page shows the hall's details and leaves out facts the hotel hasn't given", async ({ page }) => {
  await page.goto("/celebrations/halls/fourth-floor-hall");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fourth-floor banquet hall");
  await expect(page).toHaveTitle("Fourth-floor banquet hall, Sarnath | Hotel Ganga Imperial");
  const facts = page.getByRole("definition");
  await expect(page.getByRole("term").filter({ hasText: "Location" })).toBeVisible();
  await expect(facts.filter({ hasText: "Fourth floor" })).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: "Capacity" })).toBeVisible();
  await expect(facts.filter({ hasText: "Up to 300 guests" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ideal for" })).toBeVisible();
  for (const use of ["Weddings", "Receptions", "Corporate events", "Family functions"])
    await expect(page.getByRole("listitem").filter({ hasText: use }).first()).toBeVisible();
  for (const feature of ["In-house catering", "AV equipment", "Dedicated event coordination"])
    await expect(page.getByRole("listitem").filter({ hasText: feature }).first()).toBeVisible();
  await expect(page.getByText("Representative photo", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Capacity, layout and availability for your date are confirmed in the hotel's reply."),
  ).toBeVisible();
  // Area and seating styles aren't known yet: nothing is shown for them.
  await expect(page.getByRole("heading", { name: /Seating/ })).toHaveCount(0);
  await expect(page.getByRole("term").filter({ hasText: "Area" })).toHaveCount(0);
  // Links on to the other hall and to the packages.
  await expect(page.getByRole("link", { name: /Lower-level banquet hall/ })).toHaveAttribute(
    "href",
    "/celebrations/halls/lower-level-hall",
  );
  await expect(page.getByRole("link", { name: /Compare banquet packages/ }).first()).toHaveAttribute(
    "href",
    "/celebrations/packages",
  );
});

test("enquiring about a hall opens the request form with that hall chosen, and the receipt names it", async ({
  page,
}) => {
  await page.goto("/celebrations/halls/fourth-floor-hall");
  await page.getByRole("main").getByRole("link", { name: "Enquire about this hall" }).click();
  await expect(page).toHaveURL(/\/book\?type=banquet&hall=fourth-floor-hall$/);
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  const group = page.getByRole("radiogroup", { name: "Hall or package preference" });
  await expect(group.getByRole("radio", { name: /Fourth-floor banquet hall/ })).toBeChecked();
  await expect(group.getByRole("radio", { name: /Gold Package/ })).toBeVisible();
  await expect(group.getByRole("radio", { name: /Not sure yet/ })).not.toBeChecked();
  const slip = page.getByRole("complementary", { name: "Your request" });
  await expect(slip).toContainText("Fourth-floor banquet hall");
  await expect(slip).not.toContainText("Banquet hall - ");

  await page.locator("#arrival").fill(hotelDate(60));
  await page.locator("#name").fill(uniqueGuest("E2E Hall"));
  await page.locator("#mobile").fill("+91 98765 43210");
  await page.getByRole("button", { name: "Send reservation request" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Request received, not yet confirmed" })).toBeVisible();
  const receipt = page.getByRole("main");
  await expect(receipt).toContainText("Fourth-floor banquet hall");
  await expect(receipt).not.toContainText("Banquet hall - ");
});

test("a link to a hall that is no longer offered falls back to 'Not sure yet'", async ({ page }) => {
  await page.goto("/book?type=banquet&hall=no-such-hall");
  await expect(page.getByRole("button", { name: "Send reservation request" })).toBeEnabled();
  const group = page.getByRole("radiogroup", { name: "Hall or package preference" });
  await expect(group.getByRole("radio", { name: /Not sure yet/ })).toBeChecked();
});

test("the packages page shows every active package with its own enquiry button", async ({ page }) => {
  await page.goto("/celebrations/packages");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const packages = [
    { name: "Silver Package", price: "₹75,000", capacity: "Up to 100 guests", item: "Sound system" },
    { name: "Gold Package", price: "₹1,50,000", capacity: "Up to 200 guests", item: "Photography" },
    {
      name: "Platinum Package",
      price: "₹2,50,000",
      capacity: "Up to 300 guests",
      item: "Bridal suite",
    },
  ];
  for (const pkg of packages) {
    const card = page.getByRole("article", { name: pkg.name });
    await expect(card).toContainText(pkg.price);
    await expect(card).toContainText(pkg.capacity);
    await expect(card.getByRole("listitem").filter({ hasText: pkg.item })).toBeVisible();
    // The package name is screen-reader text after the visible label (Chrome reads "package : Silver Package").
    const enquire = card.getByRole("link", { name: new RegExp(`^Enquire about this package\\s*: ${pkg.name}$`) });
    await expect(enquire).toHaveAttribute(
      "href",
      "/book?type=banquet&package=" + encodeURIComponent("Banquet - " + pkg.name),
    );
  }
  await expect(page.getByText("Prices and inclusions are confirmed by the hotel when it replies.")).toBeVisible();
  // Sample prices say so.
  await expect(page.getByRole("article", { name: "Gold Package" }).getByText("Sample price")).toBeVisible();
  const unsure = page.getByRole("region", { name: "Not sure which package?" });
  await expect(unsure.getByRole("link")).toHaveAttribute("href", "/book?type=banquet");
});

test("an unknown hall address is a 404", async ({ page }) => {
  const response = await page.goto("/celebrations/halls/no-such-hall");
  expect(response?.status()).toBe(404);
});

test("a hall staff add after the build gets its own page and appears on Celebrations", async ({ page }) => {
  await signIn(page);
  const name = uniqueGuest("E2E Garden hall");
  const added = await page.request.post("/api/halls", {
    data: { name, location: "Garden level", capacity: "Up to 80 guests", description: "A test hall." },
  });
  expect(added.status(), await added.text()).toBe(201);
  const hall = ((await added.json()) as { item: { id: string; slug: string } }).item;
  try {
    const response = await page.goto("/celebrations/halls/" + hall.slug);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await page.goto("/celebrations");
    await expect(page.getByRole("region", { name: "Our banquet halls" }).getByRole("article", { name })).toContainText(
      "Up to 80 guests",
    );
  } finally {
    // Leave the store as the other tests expect it: the two default halls.
    expect((await page.request.delete("/api/halls?id=" + hall.id)).status()).toBe(200);
  }
});
