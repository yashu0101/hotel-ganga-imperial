import { expect, test } from "@playwright/test";
import { addStaffBooking, signIn, uniqueGuest } from "./helpers";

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
  // A time is saved, and shown back, in the house style whatever staff type (18 December 2026).
  await page.getByLabel("Check-out time").fill("11:00 AM");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Settings saved" })).toBeVisible();
  await expect(page.getByLabel("Check-out time")).toHaveValue("11 am");

  await page.goto("/guest-information");
  await expect(page.getByRole("main").getByText(checkIn)).toBeVisible();
  // The footer on every page shows the same times.
  await expect(page.getByRole("contentinfo").getByText(checkIn)).toBeVisible();
  await expect(page.getByRole("contentinfo").getByText("11 am", { exact: true })).toBeVisible();
});

test("the team staff manage under Admin → Team is what guests see on the Contact page", async ({ page }) => {
  const team = page.getByRole("region", { name: "Meet our team" });
  await page.goto("/contact");
  await expect(team.getByRole("heading", { name: "Dinesh Singh Rathore" })).toBeVisible();
  await expect(team.getByRole("img", { name: "Dinesh Singh Rathore, General Manager" })).toBeVisible();
  await expect(team.getByRole("heading", { name: "Our front desk team" })).toBeVisible();
  await expect(team.getByRole("link", { name: "+91 72688 95995" }).first()).toHaveAttribute(
    "href",
    "tel:+917268895995",
  );

  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Team\b/ })
    .click();
  // The photo is chosen from the hotel's own pictures, with a preview.
  await page.getByRole("button", { name: "Add person" }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByLabel("Photo").selectOption({ label: "Shubham Gupta, Managing Director" });
  await expect(drawer.locator(".adm-image-field img")).toHaveAttribute("src", "/images/team-managing-director.jpeg");
  await drawer.getByRole("button", { name: "Cancel" }).click();
  const discard = page.getByRole("dialog").filter({ hasText: /discard/i });
  if (await discard.count()) await discard.getByRole("button", { name: /Discard/ }).click();

  // Hidden in the admin: gone from the Contact page; shown again: back.
  const toggle = page.getByRole("switch", { name: "On website: Dinesh Singh Rathore" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await page.goto("/contact");
  await expect(team.getByRole("heading", { name: "Our front desk team" })).toBeVisible();
  await expect(team.getByRole("heading", { name: "Dinesh Singh Rathore" })).toHaveCount(0);
  await page.goto("/admin#team");
  await page.getByRole("switch", { name: "On website: Dinesh Singh Rathore" }).click();
  await expect(page.getByRole("switch", { name: "On website: Dinesh Singh Rathore" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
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
  const fourth = page.getByRole("switch", { name: "On website: Trisul" });
  await expect(fourth).toBeVisible();
  await expect(page.getByRole("switch", { name: "On website: Tarang" })).toBeVisible();
  expect(await hallNames()).toEqual(["Trisul", "Tarang"]);

  await fourth.click();
  await expect(fourth).toHaveAttribute("aria-checked", "false");
  await expect.poll(hallNames).toEqual(["Tarang"]);

  await fourth.click();
  await expect(fourth).toHaveAttribute("aria-checked", "true");
  await expect.poll(hallNames).toEqual(["Trisul", "Tarang"]);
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

test("staff can book a particular hall from the calendar, and Requests names the hall", async ({ page }) => {
  const name = uniqueGuest("E2E Hall Booking");
  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Calendar\b/ })
    .click();
  await page
    .getByRole("button", { name: /^Add booking on / })
    .last()
    .click();
  const drawer = page.getByRole("dialog", { name: "New booking" });
  const events = drawer.getByRole("radiogroup", { name: "Events and dining" });
  await expect(events.getByRole("radio", { name: /Tarang/ })).toBeVisible();
  await events.locator("label", { hasText: "Trisul" }).click();
  await expect(events.getByRole("radio", { name: /Trisul/ })).toBeChecked();
  await expect(drawer.getByRole("region", { name: "Booking summary" })).toContainText("Trisul");
  await drawer.getByLabel("Guest name").fill(name);
  await drawer.getByLabel("Phone").fill("+91 98765 43210");
  await drawer.getByRole("button", { name: "Add booking" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Booking added for " + name })).toBeVisible();

  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Requests\b/ })
    .click();
  await page.getByRole("searchbox", { name: "Search name, phone, email or reference" }).fill(name);
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText("Hall: Trisul");
});

test("a room staff mark as sample shows guests its disclosures: card, room page, request slip", async ({ page }) => {
  // The built-in rooms are all the hotel's own now, but stored rooms stay flagged until staff untick them, and a room
  // staff add starts as a sample. Add one, check what guests see, then remove it.
  await signIn(page);
  const added = await page.request.post("/api/rooms", {
    data: {
      name: "Disclosure Test Room",
      text: "A room for checking sample labels.",
      image: "/images/image-49.jpeg",
      rate: "₹9,000/night",
      sample: true,
      sampleRate: true,
    },
  });
  expect(added.ok()).toBe(true);
  const { item } = (await added.json()) as { item: { id: string; slug: string } };
  try {
    await page.goto("/rooms");
    const card = page.getByRole("article", { name: "Disclosure Test Room" });
    await expect(card.getByText("Representative photo")).toBeVisible();
    await expect(card.getByText("Example rate")).toBeVisible();

    await page.goto(`/rooms/${item.slug}`);
    await expect(page.getByText("Representative photo").first()).toBeVisible();

    await page.goto(`/book?room=${item.slug}`);
    await expect(page.getByRole("button", { name: "Send request" })).toBeEnabled();
    const slip = page.getByRole("complementary", { name: "Your request" });
    await expect(slip.locator(".slip-photo")).toContainText("Representative photo");
    await expect(page.getByText("Some room photos are representative.")).toBeVisible();
  } finally {
    expect((await page.request.delete(`/api/rooms?id=${encodeURIComponent(item.id)}`)).ok()).toBe(true);
  }
});
