import { expect, test } from "@playwright/test";
import { addStaffBooking, signIn, skipWelcome, uniqueGuest } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
});

test("a deleted request goes to Deleted, can be restored, and both steps appear in Activity", async ({ page }) => {
  const name = uniqueGuest("E2E Deleted Guest");
  await signIn(page);
  const reference = (await addStaffBooking(page, name)).slice(0, 8).toUpperCase();
  await page.reload();
  const nav = page.getByRole("navigation");

  await nav.getByRole("link", { name: /^Requests\b/ }).click();
  await page.getByRole("searchbox", { name: "Search name, phone, email or reference" }).fill(name);
  await page.getByRole("row").filter({ hasText: name }).getByRole("button", { name }).click();
  await page.getByRole("complementary").getByRole("button", { name: "Delete request" }).click();
  const confirm = page.getByRole("dialog");
  await expect(confirm).toContainText("restore it for 30 days");
  await confirm.getByRole("button", { name: "Delete request" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Moved to Deleted" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(0);

  await nav.getByRole("link", { name: /^Deleted\b/ }).click();
  const deletedRow = page.getByRole("row").filter({ hasText: name });
  await expect(deletedRow).toContainText(reference);
  await deletedRow.getByRole("button", { name: /Restore/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "request is back" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(0);

  await nav.getByRole("link", { name: /^Requests\b/ }).click();
  await page.getByRole("searchbox", { name: "Search name, phone, email or reference" }).fill(name);
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(1);

  // The activity log names the request by its reference only.
  await nav.getByRole("link", { name: /^Activity\b/ }).click();
  const entries = page.getByRole("row").filter({ hasText: reference });
  await expect(entries.filter({ hasText: "Deleted" })).toHaveCount(1);
  await expect(entries.filter({ hasText: "Restored" })).toHaveCount(1);
  await expect(page.getByRole("table")).not.toContainText(name);
});

test("hotel policies saved in Settings appear on the guest information page", async ({ page }) => {
  const checkIn = "1:00 pm (" + Date.now().toString(36) + ")";
  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Settings\b/ })
    .click();
  await page.getByLabel("Check-in time").fill(checkIn);
  await page.getByLabel("Check-out time").fill("11:00 am");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Settings saved" })).toBeVisible();

  await page.goto("/guest-information");
  await expect(page.getByText(checkIn)).toBeVisible();
});

test("the team staff manage under Admin → Team is what guests see on the Contact page", async ({ page }) => {
  const team = page.getByRole("region", { name: "Meet our team" });
  await page.goto("/contact");
  await expect(team.getByRole("heading", { name: "Dinesh Ji" })).toBeVisible();
  await expect(team.getByRole("img", { name: "Dinesh Ji, General Manager" })).toBeVisible();
  await expect(team.getByRole("heading", { name: "Our front desk team" })).toBeVisible();
  await expect(team.getByRole("link", { name: "+91 6388360881" }).first()).toHaveAttribute("href", "tel:+916388360881");

  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Team\b/ })
    .click();
  // The photo is chosen from the hotel's own pictures, with a preview.
  await page.getByRole("button", { name: "Add person" }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByLabel("Photo").selectOption({ label: "Ashfaque Ahmed, Founder" });
  await expect(drawer.locator(".adm-image-field img")).toHaveAttribute("src", "/images/team-founder.jpeg");
  await drawer.getByRole("button", { name: "Cancel" }).click();
  const discard = page.getByRole("dialog").filter({ hasText: /discard/i });
  if (await discard.count()) await discard.getByRole("button", { name: /Discard/ }).click();

  // Hidden in the admin: gone from the Contact page; shown again: back.
  const toggle = page.getByRole("switch", { name: "On website: Dinesh Ji" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await page.goto("/contact");
  await expect(team.getByRole("heading", { name: "Our front desk team" })).toBeVisible();
  await expect(team.getByRole("heading", { name: "Dinesh Ji" })).toHaveCount(0);
  await page.goto("/admin#team");
  await page.getByRole("switch", { name: "On website: Dinesh Ji" }).click();
  await expect(page.getByRole("switch", { name: "On website: Dinesh Ji" })).toHaveAttribute("aria-checked", "true");
});

test("both default halls are listed under Admin → Halls, and switching one off hides it from guests", async ({
  page,
  request,
}) => {
  // The separate request context has no staff session, so it sees what guests see.
  const hallNames = async () =>
    ((await (await request.get("/api/halls")).json()) as { name: string }[]).map(h => h.name);
  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Halls\b/ })
    .click();
  await expect(page.getByRole("heading", { name: "Halls", level: 1 })).toBeVisible();
  const fourth = page.getByRole("switch", { name: "On website: Fourth-floor banquet hall" });
  await expect(fourth).toBeVisible();
  await expect(page.getByRole("switch", { name: "On website: Lower-level banquet hall" })).toBeVisible();
  expect(await hallNames()).toEqual(["Fourth-floor banquet hall", "Lower-level banquet hall"]);

  await fourth.click();
  await expect(fourth).toHaveAttribute("aria-checked", "false");
  await expect.poll(hallNames).toEqual(["Lower-level banquet hall"]);

  await fourth.click();
  await expect(fourth).toHaveAttribute("aria-checked", "true");
  await expect.poll(hallNames).toEqual(["Fourth-floor banquet hall", "Lower-level banquet hall"]);
});

test("staff can download requests as CSV; signed-out visitors can't", async ({ page, request }) => {
  const name = uniqueGuest("E2E Export Guest");
  expect((await request.get("/api/bookings/export")).status()).toBe(401);

  await signIn(page);
  await addStaffBooking(page, name);
  const res = await page.request.get("/api/bookings/export");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  expect(res.headers()["content-disposition"]).toMatch(/attachment; filename="requests-\d{4}-\d{2}-\d{2}\.csv"/);
  const csv = await res.text();
  expect(csv).toContain("Reference,Received,Name,Phone,Email");
  expect(csv).toContain(name);
});
