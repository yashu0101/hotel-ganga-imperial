import { expect, test, type Page } from "@playwright/test";

/** The one navbar: the same items, in the same order, on every guest page. */
const LINKS = ["Rooms", "Dining", "Weddings & events", "Contact"];

function menu(page: Page) {
  return page.getByRole("banner").getByRole("navigation", { name: "Main" });
}

/** The bar's top-level items (links and dropdown buttons); dropdown panels aren't in the page while closed. */
function items(page: Page) {
  return menu(page)
    .locator("li")
    .filter({ has: page.locator(":scope > a, :scope > button") });
}

test("every guest page shows the same navbar", async ({ page }) => {
  for (const path of [
    "/",
    "/rooms",
    "/rooms/deluxe-room",
    "/dining",
    "/celebrations",
    "/celebrations/halls/fourth-floor-hall",
    "/celebrations/packages",
    "/guest-information",
    "/contact",
    "/privacy",
    "/track",
    "/book",
    "/no-such-page",
  ]) {
    await page.goto(path);
    await expect(items(page)).toHaveText(LINKS);
  }
});

test("the bar runs edge to edge: brand far left, request button far right, links midway between", async ({ page }) => {
  for (const [width, path, label] of [
    [1440, "/", "Request a stay"],
    [1280, "/celebrations", "Plan your celebration"],
    [1101, "/celebrations", "Plan your celebration"],
    [1101, "/celebrations/halls/fourth-floor-hall", "Enquire about this hall"],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    const brand = (await page.getByRole("link", { name: "Hotel Ganga Imperial, home" }).boundingBox())!;
    const phone = (await page
      .getByRole("banner")
      .getByRole("link", { name: /\+91 96218 50293/ })
      .boundingBox())!;
    const cta = (await page.getByRole("banner").getByRole("link", { name: label, exact: true }).boundingBox())!;
    const nav = (await menu(page).getByRole("list").first().boundingBox())!;
    expect(brand.x, `${width}px: brand at the left edge`).toBeLessThanOrEqual(40);
    expect(cta.x + cta.width, `${width}px: button at the right edge`).toBeGreaterThanOrEqual(width - 40 - 1);
    expect(cta.x + cta.width, `${width}px: button inside the screen`).toBeLessThanOrEqual(width - 20);
    const before = nav.x - (brand.x + brand.width);
    const after = phone.x - (nav.x + nav.width);
    expect(Math.abs(before - after), `${width}px: links midway (${before} vs ${after})`).toBeLessThanOrEqual(4);
  }
});

test("the Rooms dropdown lists each room with its rate, and all rooms", async ({ page }) => {
  await page.goto("/");
  await menu(page).getByRole("button", { name: "Rooms" }).click();
  await expect(menu(page).getByRole("link", { name: /All rooms & rates/ })).toHaveAttribute("href", "/rooms");
  const deluxe = menu(page).getByRole("link", { name: /Deluxe Room/ });
  await expect(deluxe).toHaveAttribute("href", "/rooms/deluxe-room");
  await expect(deluxe).toContainText("from ₹5,000");
  await expect(menu(page)).toContainText(
    "Indicative rates per night, before GST. The hotel confirms your rate and room when it replies.",
  );
});

test("the Weddings & events dropdown lists the halls, packages and the overview", async ({ page }) => {
  await page.goto("/");
  await menu(page).getByRole("button", { name: "Weddings & events" }).click();
  const hall = menu(page).getByRole("link", { name: /Fourth-floor banquet hall/ });
  await expect(hall).toHaveAttribute("href", "/celebrations/halls/fourth-floor-hall");
  await expect(hall).toContainText("Up to 300 guests");
  await expect(menu(page).getByRole("link", { name: /packages/i })).toHaveAttribute("href", "/celebrations/packages");
  await expect(menu(page).getByRole("link", { name: /^Weddings & events/ })).toHaveAttribute("href", "/celebrations");
});

test("a dropdown closes with Escape and gives focus back", async ({ page }) => {
  await page.goto("/");
  const trigger = menu(page).getByRole("button", { name: "Rooms" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu(page).getByRole("link", { name: /All rooms & rates/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page).getByRole("link", { name: /All rooms & rates/ })).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("a dropdown stays open when the mouse rests on it and then clicks", async ({ page }) => {
  await page.goto("/");
  const trigger = menu(page).getByRole("button", { name: "Rooms" });
  await trigger.hover();
  await page.waitForTimeout(500);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(menu(page).getByRole("link", { name: /All rooms & rates/ })).toBeVisible();
});

test("with a larger browser font the links fold before the request button runs off screen", async ({ page }) => {
  for (const width of [1101, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/celebrations");
    // The browser's "Large" font setting: everything sized in rem grows by a quarter.
    await page.evaluate(() => (document.documentElement.style.fontSize = "20px"));
    const cta = page.getByRole("banner").getByRole("link", { name: "Plan your celebration", exact: true });
    const box = (await cta.boundingBox())!;
    expect(box.x + box.width, `${width}px: button inside the screen`).toBeLessThanOrEqual(width - 20);
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  }
});

test("the links mark the current section, and the number is one tap away", async ({ page }) => {
  await page.goto("/celebrations/packages");
  await expect(menu(page).getByRole("button", { name: "Weddings & events" })).toHaveAttribute("aria-current", "page");
  await expect(menu(page).getByRole("link", { name: "Dining" })).toHaveAttribute("href", "/dining");
  await expect(menu(page).getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
  await expect(menu(page).getByRole("link", { name: "Dining" })).not.toHaveAttribute("aria-current", /.*/);
  // The hotel's main number is one tap away in the bar.
  await expect(page.getByRole("banner").getByRole("link", { name: /\+91 96218 50293/ })).toHaveAttribute(
    "href",
    "tel:+919621850293",
  );
});

test.describe("between 901 and 1100px", () => {
  for (const width of [901, 1024, 1100]) {
    test(`at ${width}px the links fold into the Menu and every control stays on screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/celebrations");
      const open = page.getByRole("button", { name: "Menu" });
      await expect(open).toBeVisible();
      await expect(items(page).first()).toBeHidden();
      const cta = page.getByRole("banner").getByRole("link", { name: "Plan your celebration", exact: true });
      const box = (await cta.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(width - 20);
      await open.click();
      const panel = page.getByRole("dialog", { name: "Menu" }).getByRole("navigation", { name: "Main menu" });
      await expect(panel.locator(":scope > ul > li > a")).toHaveText([...LINKS, "Policies & FAQs"]);
    });
  }
});

test("the reservation button follows the page: a stay, a celebration, a meal, or this room", async ({ page }) => {
  const button = (name: string) => page.getByRole("banner").getByRole("link", { name, exact: true });
  await page.goto("/");
  await expect(button("Request a stay")).toHaveAttribute("href", "/book");
  await page.goto("/celebrations");
  await expect(button("Plan your celebration")).toHaveAttribute("href", "/book?type=banquet");
  await page.goto("/dining");
  await expect(button("Plan a meal with us")).toHaveAttribute("href", "/book?type=dining");
  await page.goto("/rooms/deluxe-room");
  await expect(button("Request this room")).toHaveAttribute("href", "/book?room=deluxe-room");
});

test("on /book the navbar has no reservation button, and the page starts below the navbar", async ({ page }) => {
  await page.goto("/book");
  await expect(page.getByRole("banner").getByRole("link", { name: "Request a stay" })).toHaveCount(0);
  const bar = await page.getByRole("banner").boundingBox();
  const title = await page.getByRole("heading", { level: 1 }).boundingBox();
  expect(title!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the condensed header is no taller than 64px, and the wordmark's name includes the words it shows", async ({
    page,
  }) => {
    await page.goto("/rooms");
    const header = page.locator(".site-header");
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(64);
    // Scrolled, the header shows its bottom rule: still 64px.
    await page.evaluate(() => window.scrollBy(0, 600));
    await expect(header).toHaveClass(/is-scrolled/);
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(64);
    // WCAG 2.5.3: a voice user says what they see.
    const wordmark = page.getByRole("link", { name: "Hotel Ganga Imperial, home" });
    const shown = (await wordmark.textContent())!.replace(/\s+/g, " ").trim();
    expect("Hotel Ganga Imperial, home").toContain(shown);
  });

  test("the menu slides in, keeps focus inside, locks the page and closes with Escape", async ({ page }) => {
    await page.goto("/rooms");
    const open = page.getByRole("button", { name: "Menu" });
    await open.click();
    const dialog = page.getByRole("dialog", { name: "Menu" });
    const panel = dialog.getByRole("navigation", { name: "Main menu" });
    await expect(panel.locator(":scope > ul > li > a")).toHaveText([...LINKS, "Policies & FAQs"]);
    // Focus starts at the top of the menu, not on its last button.
    await expect(panel.getByRole("link", { name: "Rooms", exact: true })).toBeFocused();
    await expect(panel.getByRole("link", { name: "Rooms", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(panel.getByRole("link", { name: "Deluxe Room" })).toHaveAttribute("href", "/rooms/deluxe-room");
    await expect(dialog.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+919621850293");
    for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
    expect(await dialog.evaluate(d => d.contains(document.activeElement))).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("the menu closes when the window grows past 1100px", async ({ page }) => {
    await page.goto("/rooms");
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await page.setViewportSize({ width: 1200, height: 844 });
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
  });

  test("on the home page, the dates bar's and the events' own buttons stand in for the bar's request button", async ({
    page,
  }) => {
    await page.goto("/");
    const barRequest = page.getByRole("navigation", { name: "Contact the hotel" }).getByRole("link", {
      name: "Request a stay",
    });
    await expect(barRequest).toBeVisible();
    const seeRates = page.getByRole("button", { name: "See rates" });
    await seeRates.scrollIntoViewIfNeeded();
    await expect(seeRates).toBeInViewport();
    await expect(barRequest).toHaveCount(0);
    const plan = page.getByRole("main").getByRole("link", { name: "Plan your celebration" });
    await plan.scrollIntoViewIfNeeded();
    await expect(plan).toBeInViewport();
    await expect(barRequest).toHaveCount(0);
  });

  test("the phone bar offers Call, WhatsApp and the page's reservation button, but not on /book", async ({ page }) => {
    await page.goto("/dining");
    const bar = page.getByRole("navigation", { name: "Contact the hotel" });
    await expect(bar.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+919621850293");
    await expect(bar.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/919621850293/,
    );
    // One filled button in view: while the page's own request button is on screen, the bar's steps aside.
    const barRequest = bar.getByRole("link", { name: "Plan a meal with us" });
    await expect(page.getByRole("main").getByRole("link", { name: "Plan a meal with us" }).first()).toBeInViewport();
    await expect(barRequest).toHaveCount(0);
    await page.evaluate(() => window.scrollBy(0, window.innerHeight * 1.5));
    await expect(barRequest).toHaveAttribute("href", "/book?type=dining");
    await page.goto("/book");
    await expect(page.getByRole("navigation", { name: "Contact the hotel" })).toHaveCount(0);
  });
});
