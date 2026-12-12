import { expect, test } from "@playwright/test";
import { skipWelcome } from "./helpers";

for (const path of ["/privacy", "/guest-information"]) {
  test(`${path} renders`, async ({ page }) => {
    await skipWelcome(page);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
}

test("rooms list shows each room's services", async ({ page }) => {
  await skipWelcome(page);
  await page.goto("/rooms");
  const deluxe = page.locator(".stay-card", { hasText: "Deluxe Room" });
  await expect(deluxe.locator(".stay-includes li", { hasText: "Complimentary breakfast" })).toBeVisible();
  await expect(deluxe.locator(".stay-includes li", { hasText: "Wi-Fi" })).toBeVisible();
  const suite = page.locator(".stay-card", { hasText: "Suite" }).first();
  await expect(suite.locator(".stay-includes li", { hasText: "Butler service" })).toBeVisible();
  await expect(deluxe.getByRole("link", { name: /\+1 more/ })).toHaveAttribute("href", "/rooms/deluxe-room#included");
  await expect(page.getByRole("columnheader", { name: "Services" })).toBeVisible();
  await expect(page.locator(".room-comparison tbody tr", { hasText: "Suite" }).first()).toContainText("Butler service");
});
