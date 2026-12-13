import { expect, test, type Page } from "@playwright/test";

/** The one navbar: the same links, in the same order, on every guest page. */
const LINKS = ["Rooms", "Dining", "Weddings & events", "Contact"];

function menu(page: Page) {
  return page.getByRole("banner").getByRole("navigation", { name: "Main" });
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
    await expect(menu(page).getByRole("link")).toHaveText(LINKS);
  }
});

test("the links open their pages and mark the current section", async ({ page }) => {
  await page.goto("/celebrations/packages");
  const nav = menu(page);
  await expect(nav.getByRole("link", { name: "Rooms" })).toHaveAttribute("href", "/rooms");
  await expect(nav.getByRole("link", { name: "Dining" })).toHaveAttribute("href", "/dining");
  await expect(nav.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
  await expect(nav.getByRole("link", { name: "Weddings & events" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Dining" })).not.toHaveAttribute("aria-current", /.*/);
  // The hotel's main number is one tap away in the bar.
  await expect(page.getByRole("banner").getByRole("link", { name: /\+91 96218 50293/ })).toHaveAttribute(
    "href",
    "tel:+919621850293",
  );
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

  test("the menu opens full screen, keeps focus inside and closes with Escape", async ({ page }) => {
    await page.goto("/rooms");
    const open = page.getByRole("button", { name: "Menu" });
    await open.click();
    const panel = page.getByRole("navigation", { name: "Main menu" });
    await expect(panel.getByRole("link")).toHaveText([...LINKS, "Policies & FAQs"]);
    await expect(panel.getByRole("link", { name: "Rooms" })).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(open).toBeFocused();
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
