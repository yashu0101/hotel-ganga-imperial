import { expect, test, type Page } from "@playwright/test";
import { skipWelcome } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
});

/** The one navbar: the same links, in the same order, on every guest page. */
const LINKS = ["About", "Stay", "Amenities", "Celebrate", "Dining", "Gallery", "Contact"];

function menu(page: Page) {
  return page.getByRole("banner").getByRole("navigation", { name: "Main" });
}

async function expectSameNavbar(page: Page, fontSize: string) {
  const links = menu(page).locator(".menu-destination .desktop-menu-label");
  await expect(links).toHaveText(LINKS);
  // Same type on every page.
  await expect(links.first()).toHaveCSS("font-size", fontSize);
}

test("every guest page shows the home page's navbar", async ({ page }) => {
  await page.goto("/");
  const homeSize = await menu(page)
    .locator(".menu-destination")
    .first()
    .evaluate(el => getComputedStyle(el).fontSize);
  await expectSameNavbar(page, homeSize);

  for (const path of [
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
    await expectSameNavbar(page, homeSize);
  }
});

test("away from home the links open pages or the home page's sections, and mark the current page", async ({ page }) => {
  await page.goto("/celebrations/packages");
  const nav = menu(page);
  await expect(nav.getByRole("link", { name: /About/ })).toHaveAttribute("href", "/#about");
  await expect(nav.getByRole("link", { name: /Stay/ })).toHaveAttribute("href", "/rooms");
  await expect(nav.getByRole("link", { name: /Gallery/ })).toHaveAttribute("href", "/#gallery");
  await expect(nav.getByRole("link", { name: /Contact/ })).toHaveAttribute("href", "/contact");
  await expect(nav.getByRole("link", { name: /Celebrate/ })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: /Dining/ })).not.toHaveAttribute("aria-current", /.*/);

  await nav.getByRole("link", { name: /About/ }).click();
  await expect(page).toHaveURL(/\/#about$/);
  await expect(page.locator("#about")).toBeInViewport();
});

test("on /book the navbar has no reservation button, and the page starts below the navbar", async ({ page }) => {
  await page.goto("/book");
  await expect(menu(page).getByRole("link", { name: "Request a reservation" })).toHaveCount(0);
  const bar = await page.getByRole("banner").boundingBox();
  const title = await page.getByRole("heading", { level: 1 }).boundingBox();
  expect(title!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height);
});
