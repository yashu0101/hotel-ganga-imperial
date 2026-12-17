import { expect, test, type Page } from "@playwright/test";

for (const [path, title] of [
  ["/rooms", "Rooms and suites in Sarnath"],
  ["/dining", "Triveni Multi-Cuisine Restaurant"],
  ["/banquet", "Weddings and banquets in Sarnath, Varanasi"],
  ["/guest-information", "Policies and FAQs"],
  ["/contact", "Contact and directions"],
  ["/privacy", "Privacy notice"],
  ["/track", "Track your request"],
]) {
  test(`${path} renders with its heading`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  });
}

const decode = (text: string) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

test("every page's title and description fit in a search result", async ({ request }) => {
  for (const path of [
    "/",
    "/rooms",
    "/rooms/deluxe-room",
    "/rooms/family-room",
    "/dining",
    "/banquet",
    "/banquet/halls/trisul",
    "/banquet/halls/trang",
    "/banquet/packages",
    "/contact",
    "/guest-information",
    "/privacy",
    "/track",
    "/book",
  ]) {
    const html = await (await request.get(path)).text();
    const title = decode(html.match(/<title>([^<]*)<\/title>/)![1]);
    const description = decode(html.match(/<meta name="description" content="([^"]*)"/)![1]);
    expect(title.length, `${path} title: ${title}`).toBeLessThanOrEqual(60);
    expect(description.length, `${path} description: ${description}`).toBeGreaterThanOrEqual(70);
    expect(description.length, `${path} description: ${description}`).toBeLessThanOrEqual(160);
  }
});

test("a guest's visit stores nothing in the browser until they choose a theme", async ({ page }) => {
  // The privacy notice says the theme choice is the only thing kept in the browser.
  for (const path of ["/", "/rooms", "/book"]) await page.goto(path, { waitUntil: "networkidle" });
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await page
    .getByRole("button", { name: /Use (dark|light) theme/ })
    .first()
    .click();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(["theme"]);
});

test("the footer promises a reply, not a confirmation", async ({ page }) => {
  await page.goto("/rooms");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("the hotel replies with availability and a price");
  await expect(footer).not.toContainText("confirm the details");
});

test("guest pages don't download the staff dashboard's translations", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on("response", response => {
    if (response.request().resourceType() === "script") scripts.push(response.text().catch(() => ""));
  });
  for (const path of ["/", "/book"]) await page.goto(path, { waitUntil: "networkidle" });
  const loaded = await Promise.all(scripts);
  expect(loaded.length).toBeGreaterThan(0);
  expect(loaded.filter(text => text.includes("Add booking on this day"))).toHaveLength(0);
});

test("the home page leads with its rooms and prices and ends with where the hotel is, from approved data", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A warmer welcome in Sarnath.");
  // The lowest approved rate (Deluxe, ₹4,000). A sample rate would never be quoted; no room has one now.
  await expect(page.locator(".hero-lede")).toContainText("Four room types from ₹4,000 per night + GST");
  // The hotel's travel partner, straight after the hero (the hotel's notes, 14 December 2026), linked to its own site.
  const partner = page.getByRole("complementary", { name: "Our travel partner" });
  await expect(partner).toContainText("Atlas Tour & Travels");
  await expect(partner).toContainText("founded in 1983");
  const atlas = partner.getByRole("link", { name: "Atlas Tour & Travels (opens in a new tab)", exact: true });
  await expect(atlas).toHaveAttribute("href", "https://atlastravelvns.com");
  await expect(atlas).toHaveAttribute("target", "_blank");
  // Not noreferrer: Atlas's visitor stats can show that people came from the hotel.
  await expect(atlas).toHaveAttribute("rel", "noopener");
  await expect(partner.getByRole("link")).toHaveCount(1);
  const top = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  const heroBottom = await page
    .locator('section[aria-labelledby="hero-title"]')
    .evaluate(el => el.getBoundingClientRect().bottom + window.scrollY);
  expect(await partner.evaluate(top)).toBeGreaterThanOrEqual(heroBottom - 1);
  // Where the hotel is: the last section, after the FAQ and just before the footer.
  const location = page.locator("#location");
  expect(await partner.evaluate(top)).toBeLessThan(await location.evaluate(top));
  expect(await page.locator('section[aria-labelledby="faq-heading"]').evaluate(top)).toBeLessThan(
    await location.evaluate(top),
  );
  await expect(page.locator("main > section").last()).toHaveAttribute("id", "location");
  await expect(page.getByRole("heading", { name: "Four ways to stay" })).toBeVisible();
  await expect(page.getByRole("link", { name: "a UNESCO World Heritage Site" })).toHaveAttribute(
    "href",
    "https://whc.unesco.org/en/decisions/9171",
  );
  await expect(page.getByText("Approximate distances by road")).toBeVisible();
  // No invented policy about who may use the facilities (banquet guests aren't hotel guests).
  await expect(page.getByText("Ask the hotel about opening times when you plan your stay.")).toBeVisible();
  await expect(page.getByText("Everything here is for hotel guests")).toHaveCount(0);
  // Sections with nothing approved to show are left out rather than shown empty: no offer is switched on in the
  // seeded data. The gallery shows the hotel's own photos, none of them representative.
  await expect(page.getByRole("heading", { name: "Current offers" })).toHaveCount(0);
  await expect(page.locator("#gallery img")).toHaveCount(9);
  await expect(page.locator("#gallery")).not.toContainText("Representative photo");
});

test("the dates bar opens the request form with the dates and guests filled in", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("form", { name: "Your dates" });
  await bar.getByLabel("Guests").selectOption("3");
  await bar.getByRole("button", { name: "See rates" }).click();
  await expect(page).toHaveURL(/\/book\?checkin=&checkout=&guests=3$/);
});

/** The home hero, and the box of a part of it (its photo area is `.hero-canvas`). */
const hero = (page: Page) => page.locator('section[aria-labelledby="hero-title"]');
const boxOf = async (page: Page, selector: string) => {
  const box = await hero(page).locator(selector).first().boundingBox({ timeout: 5_000 });
  expect(box, selector).not.toBeNull();
  return box!;
};
/** Scrolls to a point of the hero's walk: 0 as the photo area pins under the navbar, 1 as it lets go. */
const walkTo = (page: Page, progress: number) =>
  page.evaluate(p => {
    const track = document.querySelector<HTMLElement>(".hero-track")!;
    const css = getComputedStyle(document.documentElement);
    const header = parseFloat(css.getPropertyValue("--header-h")) || 0;
    const bar = parseFloat(css.getPropertyValue("--bar-h")) || 0;
    const top = track.getBoundingClientRect().top + window.scrollY - header;
    // Instant: the site scrolls smoothly, and a check could otherwise pass on a frame along the way.
    window.scrollTo({ top: top + p * (track.offsetHeight - (window.innerHeight - header - bar)), behavior: "instant" });
  }, progress);
const OPEN = /^inset\(0(px|%)?\)$/;

test("with reduced motion the hero is still: the welcome, the hotel's own photos, then the dates bar", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(hero(page).getByRole("img", { name: /^Hotel Ganga Imperial at night/ })).toBeVisible();
  // Each print's caption is in view and on top: what is drawn at its centre is the caption itself.
  for (const caption of [
    "Hotel Ganga Imperial at night",
    "Lobby lounge",
    "Suite sitting area",
    "Our front desk team",
  ]) {
    const figcaption = hero(page).locator("figcaption", { hasText: caption });
    await expect(figcaption).toBeVisible();
    expect(
      await figcaption.evaluate(el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + 8, r.top + r.height / 2));
      }),
      caption,
    ).toBe(true);
  }
  // No scrolling walk: the hero is about one screen of photos, then the dates bar after them.
  expect((await boxOf(page, ":scope")).height).toBeLessThan(page.viewportSize()!.height * 2);
  const photos = await boxOf(page, ".hero-canvas");
  const form = page.getByRole("form", { name: "Your dates" });
  expect((await form.boundingBox())!.y).toBeGreaterThanOrEqual(photos.y + photos.height);
  await form.scrollIntoViewIfNeeded();
  await expect(form).toBeInViewport();
  await expect(hero(page).getByRole("link", { name: "See the rooms" })).toBeVisible();
  // The walk's lobby caption only appears while walking.
  await expect(hero(page).locator(".hero-inside")).toBeHidden();
});

test("printing the home page prints the hero still, without the walk's empty pages", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  await page.goto("/");
  expect((await boxOf(page, ":scope")).height).toBeLessThan(page.viewportSize()!.height * 2);
});

test("the hero walks from the photo collage through the doors to the dates bar as you scroll", async ({ page }) => {
  await page.goto("/");
  // A walk of two screens of scrolling (the track's height beyond the pinned photo area), opening on the facade as a
  // print (clipped to its rectangle).
  const walk = (await boxOf(page, ".hero-track")).height - (await boxOf(page, ".hero-stage")).height;
  expect(walk / page.viewportSize()!.height).toBeCloseTo(2, 1);
  const form = page.getByRole("form", { name: "Your dates" });
  const room = hero(page).locator(".hero-room");
  const facade = hero(page).locator(".hero-face-window");
  await expect(form).not.toBeInViewport();
  await expect(room).toHaveCSS("opacity", "0");
  await expect(facade).toHaveCSS("clip-path", /^inset\(\S+ \S+ \S+ \S+\)$/);
  await expect(facade).not.toHaveCSS("clip-path", OPEN);
  // Halfway, the photo area is pinned under the navbar and the facade has opened to fill it.
  await walkTo(page, 0.5);
  await expect(facade).toHaveCSS("clip-path", OPEN);
  expect((await boxOf(page, ".hero-stage")).y).toBeCloseTo(72, 0);
  // The room comes in over the lobby, never through it to the facade behind.
  await walkTo(page, 0.74);
  await expect(hero(page).locator(".hero-lobby")).toHaveCSS("opacity", "1");
  // Reaching the dates bar ends the walk in the room.
  await form.scrollIntoViewIfNeeded();
  await expect(form).toBeInViewport();
  await expect(room).toHaveCSS("opacity", "1");
  // Over the photo, the room types and their "from" price are in the night panel's main ink, not its muted one.
  await expect(
    hero(page)
      .locator(".hero-end")
      .getByText(/^Deluxe Room/),
  ).toHaveCSS("color", "rgb(239, 232, 220)");
});

test("tabbing to the hero's dates bar brings it into view at the end of the walk", async ({ page }) => {
  await page.goto("/");
  const checkin = page.getByRole("form", { name: "Your dates" }).getByLabel("Check-in");
  await checkin.focus();
  await expect(checkin).toBeFocused();
  await expect(checkin).toBeInViewport();
  await expect(hero(page).locator(".hero-room")).toHaveCSS("opacity", "1");
});

test("on a short laptop window the hero's scroll hint keeps clear of the welcome", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await page.goto("/");
  const hint = (await hero(page).getByText("Scroll", { exact: true }).boundingBox())!;
  const tagline = (await hero(page).getByText("Grandeur by the Ganges", { exact: true }).boundingBox())!;
  expect(hint.y).toBeGreaterThanOrEqual(tagline.y + tagline.height);
});

test("with a larger browser font the hero's welcome never slides under the navbar", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 125% }" });
  const place = (await hero(page).getByText("Sarnath, Varanasi", { exact: true }).boundingBox())!;
  expect(place.y).toBeGreaterThanOrEqual(72);
});

test("on phones the hero's welcome comes first, then the photos and the dates bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const heading = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  const photos = await boxOf(page, ".hero-canvas");
  expect(heading.y + heading.height).toBeLessThanOrEqual(photos.y);
  expect(photos.height).toBeGreaterThan(300);
  // The dates bar's band may slide over the photos' lower part while walking, never above their middle.
  expect((await page.getByRole("form", { name: "Your dates" }).boundingBox())!.y).toBeGreaterThan(
    photos.y + photos.height / 2,
  );
});

test("room cards show each room's inclusions and its one rate, with the hotel's own photos", async ({ page }) => {
  await page.goto("/rooms");
  const deluxe = page.getByRole("article", { name: "Deluxe Room" });
  await expect(deluxe.getByRole("listitem").filter({ hasText: "Complimentary breakfast" })).toBeVisible();
  // Its six inclusions all fit on the card (the mini-bar went on 14 December), so there is no "+1 more" link.
  await expect(deluxe.getByRole("listitem").filter({ hasText: "City view" })).toBeVisible();
  await expect(deluxe.getByRole("link", { name: /more/ })).toHaveCount(0);
  await expect(deluxe.locator(".room-rate")).toContainText("₹4,000");
  await expect(deluxe.locator(".room-rate")).toContainText("per night + GST");
  await expect(deluxe.locator(".room-rate")).not.toContainText("%"); // no GST rate, as the hotel asked
  await expect(deluxe.locator(".room-rate")).not.toContainText(/single|double/);
  await expect(page.getByText("Representative photo")).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Family Room" }).getByText("Sample rate")).toHaveCount(0);
  await expect(
    page.getByRole("article", { name: "Suite" }).getByRole("listitem").filter({ hasText: "Butler service" }),
  ).toBeVisible();
  // No room has an approved size, bed or occupancy yet, so there is nothing to compare beyond the rate.
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("a room page has its facts, inclusions and other rooms, and no unapproved facts", async ({ page }) => {
  await page.goto("/rooms/premium-room");
  await expect(page).toHaveTitle("Premium Room in Sarnath, Varanasi | Hotel Ganga Imperial");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Rooms");
  await expect(page.getByRole("heading", { name: "In the room" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Room facts" })).toHaveCount(0);
  // The Premium Room has its own photo, never the Deluxe Room's.
  await expect(page.locator(".room-detail-photo img")).toHaveAttribute("src", /room-premium/);
  await expect(page.getByRole("heading", { name: "Other rooms" })).toBeVisible();
  await expect(
    page.getByRole("article", { name: "Deluxe Room" }).getByRole("link", { name: /Room details/ }),
  ).toHaveAttribute("href", "/rooms/deluxe-room");
  // Its address while it was called the Superior Room still leads here.
  await page.goto("/rooms/superior-room");
  await expect(page).toHaveURL(/\/rooms\/premium-room$/);
});

test("dining labels sample prices and shows the opening hours", async ({ page }) => {
  await page.goto("/dining");
  await expect(page.getByRole("heading", { name: "Menu and prices" })).toBeVisible();
  const breakfast = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Breakfast Buffet" }) });
  await expect(breakfast.getByText("Sample price")).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: "Triveni restaurant" }).first()).toBeVisible();
});

test("contact lists each number with what it is for, then the address", async ({ page }) => {
  await page.goto("/contact");
  const lines = page.locator(".contact-lines");
  for (const [shown, href] of [
    ["+91 96218 50293", "tel:+919621850293"],
    ["+91 96218 50294", "tel:+919621850294"],
    ["+91 96218 50292", "tel:+919621850292"],
  ])
    await expect(lines.getByRole("link", { name: shown })).toHaveAttribute("href", href);
  const line = (number: string) => lines.getByRole("listitem").filter({ hasText: number });
  await expect(line("+91 96218 50293")).toContainText("Front desk · calls and WhatsApp");
  await expect(line("+91 96218 50294")).toContainText("Reservations · calls");
  await expect(line("+91 96218 50292")).toContainText("Reservations · calls");
  await expect(line("+91 96218 50294")).not.toContainText("WhatsApp");
  const box = page.getByRole("region", { name: "Call, write or visit us" });
  await expect(box.getByText(/Ledhupur, Near Power House, Sarnath/)).toBeVisible();
  await expect(box.getByRole("link", { name: /Get directions/ })).toHaveAttribute("href", /google\.com\/maps/);

  // The people come first, so the intro links down to the boxes, which land just below the sticky navbar. Reduced
  // motion makes the jump instant, so the position is final when it is measured.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("link", { name: "Phone numbers and directions" }).click();
  await expect(page).toHaveURL(/#contact-details$/);
  const bar = (await page.getByRole("banner").boundingBox())!;
  const landed = (await page.locator("#contact-details").boundingBox())!.y;
  expect(landed).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  expect(landed).toBeLessThanOrEqual(bar.y + bar.height + 24);
});

test("contact shows one filled button at a time, even with the footer's invitation in view", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/contact");
  // The boxes' request button near the top of the screen, so the footer's invitation below it is in view too.
  const request = page.locator("#contact-details").getByRole("link", { name: "Request a stay" });
  await request.evaluate(el => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 120));
  // The navbar's request button is always there; the page itself shows one filled button.
  const filledInView = await page.evaluate(
    () =>
      [...document.querySelectorAll('[data-variant="default"], [data-variant="cta"]')].filter(el => {
        const r = el.getBoundingClientRect();
        return !el.closest("header") && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
      }).length,
  );
  expect(filledInView).toBe(1);
});

test("contact numbers never break inside, however narrow the two boxes get", async ({ page }) => {
  // 901px: the narrowest two-column layout, where "Front desk · calls and WhatsApp" leaves the least room.
  for (const width of [901, 960, 1101]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/contact");
    // One rectangle per line of the number's text.
    const lines = await page.locator(".contact-lines .num").evaluateAll(nums =>
      nums.map(n => {
        const range = document.createRange();
        range.selectNodeContents(n);
        return [n.textContent, range.getClientRects().length];
      }),
    );
    for (const [number, rects] of lines) expect(rects, `${number} at ${width}px`).toBe(1);
  }
});

test("the founder panel right after the contact intro has even padding and a single edge", async ({ page }) => {
  await page.goto("/contact");
  const founder = page.getByRole("region", { name: "Mr. Dilip Gupta" });
  const [top, bottom, introRule] = await founder.evaluate(el => {
    const s = getComputedStyle(el);
    return [s.paddingTop, s.paddingBottom, getComputedStyle(el.previousElementSibling!).borderBottomWidth];
  });
  expect(top).toBe(bottom);
  // The colour change (or, in the dark theme, the panel's own rule) is the edge: no second rule above it.
  expect(introRule).toBe("0px");
});

test("the privacy notice only mentions the theme choice as stored in the browser", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByText("If you choose a light or dark theme")).toBeVisible();
  await expect(page.getByText(/welcome animation/)).toHaveCount(0);
});

test("the menu's Services link lands on its section, below the sticky navbar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/rooms");
  const menu = page.getByRole("banner").getByRole("navigation", { name: "Main" });
  const below = async (heading: ReturnType<Page["getByRole"]>) => {
    const bar = (await page.getByRole("banner").boundingBox())!;
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  };

  await menu.getByRole("link", { name: "Services" }).click();
  await expect(page).toHaveURL(/\/#services$/);
  const services = page.getByRole("heading", { level: 2, name: "Services" });
  await expect(services).toBeInViewport();
  await below(services);
});

test("a room address that doesn't exist is a 404 with its own title, not a placeholder room's", async ({ page }) => {
  for (const path of ["/rooms/no-such-room", "/no-such-page"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page).toHaveTitle("Page not found | Hotel Ganga Imperial");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});
