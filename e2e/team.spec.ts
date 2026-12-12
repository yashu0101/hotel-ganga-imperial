import { expect, test } from "@playwright/test";
import { skipWelcome } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
});

async function checkTeam(page: import("@playwright/test").Page) {
  const team = page.getByRole("region", { name: "Meet our team" });
  await expect(team.getByRole("heading", { name: "Meet our team", level: 2 })).toBeVisible();

  // Front desk: Call and WhatsApp.
  const frontDesk = team
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Our front desk team" }) });
  const frontDeskButtons = frontDesk.getByRole("group", { name: "Connect with Our front desk team" });
  await expect(frontDeskButtons.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+919621850293");
  await expect(frontDeskButtons.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/919621850293\?text=/,
  );

  // General Manager: Call only.
  const gm = team.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Dinesh Ji" }) });
  await expect(gm.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+916388360881");
  await expect(gm.getByRole("link", { name: /WhatsApp/ })).toHaveCount(0);

  await expect(team.getByText("Ashfaque started Atlas Tour & Travels in 1983", { exact: false })).toBeVisible();
}

test("the home page shows Meet our team with Call and WhatsApp buttons", async ({ page }) => {
  await page.goto("/");
  await checkTeam(page);
});

test("the Contact page shows the same team section", async ({ page }) => {
  await page.goto("/contact");
  await checkTeam(page);
});
