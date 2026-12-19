import { expect, test } from "@playwright/test";
import { hotelDate, sendRoomRequest, signIn, uniqueGuest } from "./helpers";

test("staff sign in, find a guest's request, and sign out", async ({ page, request }) => {
  const name = uniqueGuest("E2E Admin Guest");
  const reference = await sendRoomRequest(request, name);

  await signIn(page);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();

  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Requests\b/ })
    .click();
  await expect(page).toHaveURL(/#requests$/);
  await expect(page.getByRole("heading", { level: 1, name: "Requests" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search name, phone, email or reference" }).fill(name);
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(reference.slice(0, 8).toUpperCase());

  // Opening the request shows its details beside the list.
  await row.getByRole("button", { name }).click();
  await expect(page).toHaveURL(new RegExp("#requests/" + reference + "$"));

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/login$/);
  await expect(page.getByRole("heading", { level: 1, name: "Admin login" })).toBeVisible();

  // The session is over: the dashboard sends staff back to the login page.
  await page.goto("/admin");
  await page.waitForURL(/\/login$/);
  expect((await page.request.get("/api/auth/me")).ok()).toBe(false);
});

test("a wrong password is refused and stays on the login page", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("e2e@example.com");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  const email = page.getByLabel("Email");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription("Invalid email or password.");
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/auth/me")).ok()).toBe(false);
});

test("an 'Any room type' request appears in Requests and the calendar, and room filters still work", async ({
  page,
  request,
}) => {
  const name = uniqueGuest("E2E Any Room");
  const res = await request.post("/api/book", {
    data: {
      name,
      mobile: "+91 98765 43210",
      roomType: "Any room type",
      checkin: hotelDate(1),
      checkout: hotelDate(3),
      guests: 3,
      roomsRequested: 2,
      website: "",
    },
  });
  expect(res.status(), await res.text()).toBe(201);

  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Requests\b/ })
    .click();
  await page.getByRole("searchbox", { name: "Search name, phone, email or reference" }).fill(name);
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText("Any room type");

  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Calendar\b/ })
    .click();
  // The stay starts tomorrow, which may be next month.
  if (hotelDate(1).slice(0, 7) !== hotelDate(0).slice(0, 7))
    await page.getByRole("button", { name: "Next month" }).click();
  const bar = page.getByRole("button", { name: new RegExp("^" + name + ", Any room type × 2") }).first();
  await expect(bar).toBeVisible();

  // A particular room type leaves it out (it has no room yet); "All room types" brings it back.
  const show = page.getByLabel("Show");
  const firstRoom = (await show.locator("option").nth(1).textContent()) ?? "";
  await show.selectOption({ label: firstRoom });
  await expect(page.getByRole("button", { name: new RegExp("^" + name) })).toHaveCount(0);
  await show.selectOption({ label: "All room types" });
  await expect(bar).toBeVisible();
});

test("staff give a room a tagline and extra photos", async ({ page }) => {
  type Room = { id: string; name: string; tagline: string; photos: string[] };
  const suite = async () =>
    ((await (await page.request.get("/api/rooms")).json()) as Room[]).find(r => r.name === "Suite")!;
  const tagline = "A living room of your own " + Date.now().toString(36);
  await signIn(page);
  const before = await suite();
  try {
    await page
      .getByRole("navigation")
      .getByRole("link", { name: /^Room types\b/ })
      .click();
    await page.getByRole("button", { name: "Edit: Suite" }).click();
    const drawer = page.getByRole("dialog");
    await drawer.getByLabel("Tagline").fill(tagline);
    const photos = drawer.getByRole("group", { name: "More photos" });
    // The photo it already has is ticked; a second one is added after it.
    await expect(photos.getByRole("checkbox", { name: "Suite sitting area" })).toBeChecked();
    await photos.getByRole("checkbox", { name: "Guest room with twin beds" }).check();
    await drawer.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
    const after = await suite();
    expect(after.tagline).toBe(tagline);
    expect(after.photos).toEqual(["/images/room-suite-lounge.jpeg", "/images/room-twin.jpeg"]);
  } finally {
    const res = await page.request.patch("/api/rooms", {
      data: { id: before.id, tagline: before.tagline, photos: before.photos },
    });
    expect(res.ok()).toBe(true);
  }
});
