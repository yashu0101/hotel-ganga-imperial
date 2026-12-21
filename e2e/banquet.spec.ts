import { expect, test } from "@playwright/test";
import { hotelDate, signIn, uniqueGuest } from "./helpers";

const HALLS = [
  { name: "Trisul", slug: "trisul", capacity: "Up to 300 guests" },
  { name: "Tarang", slug: "tarang", capacity: "Up to 150 guests" },
];

test("the Banquet page lists both halls with their capacity and links to their pages and the packages", async ({
  page,
}) => {
  await page.goto("/banquet");
  const halls = page.getByRole("region", { name: "Our banquet halls" });
  for (const [i, hall] of HALLS.entries()) {
    // Numbered rows, as the rooms are on /rooms.
    const row = halls.getByRole("article", { name: hall.name });
    await expect(row).toContainText(`0${i + 1} / 0${HALLS.length}`);
    await expect(row).toContainText(hall.capacity);
    // The hall's name is screen-reader text after the visible label (Chrome reads "hall : Trisul").
    await expect(row.getByRole("link", { name: new RegExp(`^Explore the hall\\s*: ${hall.name}$`) })).toHaveAttribute(
      "href",
      "/banquet/halls/" + hall.slug,
    );
    await expect(
      row.getByRole("link", { name: new RegExp(`^or enquire now\\s+about the ${hall.name}$`) }),
    ).toHaveAttribute("href", "/book?type=banquet&hall=" + hall.slug);
  }
  await expect(page.getByRole("link", { name: "Compare all packages" })).toHaveAttribute("href", "/banquet/packages");
  await expect(page.getByRole("heading", { name: "How a banquet request works" })).toBeVisible();
  // The halls share one sample photo: it is shown once, labelled, rather than repeated on every card.
  await expect(page.getByText("Representative photo", { exact: true })).toHaveCount(1);
});

test("a hall page shows the hall's details and leaves out facts the hotel hasn't given", async ({ page }) => {
  await page.goto("/banquet/halls/trisul");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trisul");
  await expect(page).toHaveTitle("Trisul banquet hall, Sarnath | Hotel Ganga Imperial");
  const facts = page.getByRole("definition");
  await expect(page.getByRole("term").filter({ hasText: "Location" })).toBeVisible();
  await expect(facts.filter({ hasText: "Fourth floor" })).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: "Capacity" })).toBeVisible();
  await expect(facts.filter({ hasText: "Up to 300 guests" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ideal for" })).toBeVisible();
  for (const use of ["Weddings", "Receptions", "Corporate events", "Family functions"])
    await expect(page.getByRole("listitem").filter({ hasText: use }).first()).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "In-house catering" }).first()).toBeVisible();
  // Equipment and coordination the hotel hasn't confirmed (17 December 2026) aren't listed.
  for (const feature of ["AV equipment", "Dedicated event coordination"])
    await expect(page.getByRole("listitem").filter({ hasText: feature })).toHaveCount(0);
  await expect(page.getByText("Representative photo", { exact: true })).toBeVisible();
  await expect(
    page.getByText("We confirm the number of guests, seating layout and availability for your date when we reply."),
  ).toBeVisible();
  // Area and seating styles aren't known yet: nothing is shown for them.
  await expect(page.getByRole("heading", { name: /Seating/ })).toHaveCount(0);
  await expect(page.getByRole("term").filter({ hasText: "Area" })).toHaveCount(0);
  // Links on to the other hall and to the packages.
  await expect(page.getByRole("link", { name: /Tarang/ })).toHaveAttribute("href", "/banquet/halls/tarang");
  await expect(page.getByRole("link", { name: /Compare banquet packages/ }).first()).toHaveAttribute(
    "href",
    "/banquet/packages",
  );
});

test("enquiring about a hall opens the request form with that hall chosen, and the receipt names it", async ({
  page,
}) => {
  await page.goto("/banquet/halls/trisul");
  await page.getByRole("main").getByRole("link", { name: "Enquire about this hall" }).click();
  await expect(page).toHaveURL(/\/book\?type=banquet&hall=trisul$/);
  await expect(page.getByRole("button", { name: "Send request" })).toBeEnabled();
  const group = page.getByRole("radiogroup", { name: "Hall or package preference" });
  await expect(group.getByRole("radio", { name: /Trisul/ })).toBeChecked();
  await expect(group.getByRole("radio", { name: /Gold Package/ })).toBeVisible();
  await expect(group.getByRole("radio", { name: /Not sure yet/ })).not.toBeChecked();
  const slip = page.getByRole("complementary", { name: "Your request" });
  await expect(slip).toContainText("Trisul");
  await expect(slip).not.toContainText("Banquet hall - ");

  await page.locator("#arrival").fill(hotelDate(60));
  await page.locator("#name").fill(uniqueGuest("E2E Hall"));
  await page.locator("#mobile").fill("+91 98765 43210");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Request received, not yet confirmed" })).toBeVisible();
  const receipt = page.getByRole("main");
  await expect(receipt).toContainText("Trisul");
  await expect(receipt).not.toContainText("Banquet hall - ");
});

test("a link to a hall that is no longer offered falls back to 'Not sure yet'", async ({ page }) => {
  await page.goto("/book?type=banquet&hall=no-such-hall");
  await expect(page.getByRole("button", { name: "Send request" })).toBeEnabled();
  const group = page.getByRole("radiogroup", { name: "Hall or package preference" });
  await expect(group.getByRole("radio", { name: /Not sure yet/ })).toBeChecked();
});

test("the packages page shows every active package with its own enquiry button", async ({ page }) => {
  await page.goto("/banquet/packages");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const packages = [
    // No package has a price the hotel has given, so each says "Price on request" (17 December 2026).
    { name: "Silver Package", price: "Price on request", capacity: "Up to 100 guests", item: "Sound system" },
    { name: "Gold Package", price: "Price on request", capacity: "Up to 200 guests", item: "Stage set-up" },
    { name: "Platinum Package", price: "Price on request", capacity: "Up to 300 guests", item: "Floral decoration" },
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
  await expect(page.getByText("We confirm prices and inclusions in our quote.")).toBeVisible();
  // Example packages say so, and list nothing the hotel hasn't confirmed.
  await expect(page.getByRole("article", { name: "Gold Package" }).getByText("Example package")).toBeVisible();
  for (const unconfirmed of ["Valet parking", "Bridal suite", "Photography"])
    await expect(page.getByRole("listitem").filter({ hasText: unconfirmed })).toHaveCount(0);
  const unsure = page.getByRole("region", { name: "Not sure which package?" });
  await expect(unsure.getByRole("link", { name: "Plan your banquet" })).toHaveAttribute("href", "/book?type=banquet");
});

test("old /celebrations links land on the same Banquet page", async ({ page }) => {
  for (const [from, to] of [
    ["/celebrations", "/banquet"],
    ["/celebrations/packages", "/banquet/packages"],
    ["/celebrations/halls/trisul", "/banquet/halls/trisul"],
  ]) {
    const response = await page.request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    expect(response.headers().location, from).toBe(to);
  }
  await page.goto("/celebrations/halls/tarang");
  await expect(page).toHaveURL(/\/banquet\/halls\/tarang$/);
  await expect(page.getByRole("heading", { level: 1, name: "Tarang" })).toBeVisible();
  // The hall's address while its name was misspelled "Trang", also by way of /celebrations.
  for (const old of ["/banquet/halls/trang", "/celebrations/halls/trang"]) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/banquet\/halls\/tarang$/);
  }
});

test("an unknown hall address is a 404", async ({ page }) => {
  const response = await page.goto("/banquet/halls/no-such-hall");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle("Page not found | Hotel Ganga Imperial");
});

test("the party size comes before the halls, and a hall or package too small for it is flagged", async ({ page }) => {
  await page.goto("/book?type=banquet&hall=tarang");
  await expect(page.getByRole("button", { name: "Send request" })).toBeEnabled();
  const guests = page.getByLabel("Number of guests", { exact: true });
  const group = page.getByRole("radiogroup", { name: "Hall or package preference" });
  // Choosing a hall doesn't set the party size, so the guest count is asked first.
  const [field, list] = await Promise.all([guests.boundingBox(), group.boundingBox()]);
  expect(field!.y).toBeLessThan(list!.y);
  await expect(group.getByRole("radio", { name: /Silver Package/ })).toHaveAccessibleName(/Price on request/);

  await guests.fill("300");
  const tarang = group.getByRole("radio", { name: /Tarang/ });
  await expect(tarang).toBeChecked();
  await expect(tarang).toHaveAccessibleDescription("Holds fewer than 300 guests");
  await expect(group.getByRole("radio", { name: /Trisul/ })).not.toHaveAccessibleDescription(/Fewer/);
  await expect(page.getByText("Tarang holds up to 150 guests, and you have 300.")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Your request" })).toContainText("300");

  // A hall that fits clears the note; the request can be sent either way.
  await group.getByRole("radio", { name: /Trisul/ }).check();
  await expect(page.getByText(/holds up to .* guests, and you have/)).toHaveCount(0);
});

test("a hall staff add after the build gets its own page and appears on the Banquet page", async ({ page }) => {
  await signIn(page);
  const name = uniqueGuest("E2E Garden hall");
  const added = await page.request.post("/api/halls", {
    data: { name, location: "Garden level", capacity: "Up to 80 guests", description: "A test hall." },
  });
  expect(added.status(), await added.text()).toBe(201);
  const hall = ((await added.json()) as { item: { id: string; slug: string } }).item;
  try {
    const response = await page.goto("/banquet/halls/" + hall.slug);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await page.goto("/banquet");
    await expect(page.getByRole("region", { name: "Our banquet halls" }).getByRole("article", { name })).toContainText(
      "Up to 80 guests",
    );
  } finally {
    // Leave the store as the other tests expect it: the two default halls.
    expect((await page.request.delete("/api/halls?id=" + hall.id)).status()).toBe(200);
  }
});
