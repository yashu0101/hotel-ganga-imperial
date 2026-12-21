import { expect, test, type Page } from "@playwright/test";
import { hotelDate, signIn, uniqueGuest } from "./helpers";

for (const [path, title] of [
  ["/rooms", "Spaces to unwind. Moments to remember."],
  ["/dining", "Triveni Multi-Cuisine Restaurant"],
  ["/dining/bar", "Re-Treat Bar"],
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

/** The hero's opening line: what the hotel offers, all under one roof (18 December 2026). */
const HERO_LEDE =
  "Four room types, the Triveni Multi-Cuisine Restaurant and banquet halls for weddings and events, all under one roof.";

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
    "/dining/bar",
    "/banquet",
    "/banquet/halls/trisul",
    "/banquet/halls/tarang",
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
  for (const path of ["/book", "/rooms", "/"]) await page.goto(path, { waitUntil: "networkidle" });
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await page
    .getByRole("contentinfo")
    .getByRole("button", { name: /Use (dark|light) theme/ })
    .click();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(["theme"]);
});

test("the footer promises a reply, not a confirmation", async ({ page }) => {
  await page.goto("/rooms");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("we will reply with availability and a quote");
  await expect(footer).not.toContainText("confirm the details");
});

test("the footer carries the light/dark switch", async ({ page }) => {
  await page.goto("/rooms");
  const html = page.locator("html");
  const before = (await html.getAttribute("data-theme"))!;
  await page
    .getByRole("contentinfo")
    .getByRole("button", { name: /Use (dark|light) theme/ })
    .click();
  await expect(html).not.toHaveAttribute("data-theme", before);
});

test("the footer's invitation explores the rooms, or sends a request on /rooms itself", async ({ page }) => {
  await page.goto("/contact");
  const invite = page.getByRole("contentinfo").getByRole("region", { name: "Your next escape begins here." });
  // One filled button, then a quieter link for guests who already have dates.
  await expect(invite.getByRole("link", { name: "Explore our rooms" })).toHaveAttribute("href", "/rooms");
  await expect(invite.getByRole("link", { name: "Request a stay" })).toHaveAttribute("href", "/book");
  await expect(invite.locator("[data-reserve-cta]")).toHaveCount(1);

  // On /rooms, exploring the rooms would lead back to the same page, so the button sends the request.
  await page.goto("/rooms");
  const onRooms = page.getByRole("contentinfo").getByRole("region", { name: "Your next escape begins here." });
  await expect(onRooms.getByRole("link", { name: "Request a stay" })).toHaveAttribute("href", "/book");
  await expect(onRooms.getByRole("link", { name: "Explore our rooms" })).toHaveCount(0);

  // Pages ending with their own request band have no second invitation.
  await page.goto("/dining");
  await expect(
    page.getByRole("contentinfo").getByRole("region", { name: "Your next escape begins here." }),
  ).toHaveCount(0);
});

test("the footer links only to pages that exist, and shows no social icons until the hotel's pages are set", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const hrefs = await footer.locator("a[href^='/']").evaluateAll(links => links.map(a => a.getAttribute("href")!));
  for (const href of new Set(hrefs)) expect((await request.get(href)).status(), href).toBe(200);
  // No addresses are set in the test environment, so the row of social icons is left out.
  await expect(footer.getByRole("list", { name: "Our social media pages" })).toHaveCount(0);
});

test("the footer fits a phone without scrolling sideways", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
});

test("the footer says who answers each number, the hotel's lines first, then the team's", async ({ page }) => {
  await page.goto("/rooms");
  const footer = page.getByRole("contentinfo");
  const phones = footer.getByRole("link", { name: /\+91/ });
  // Each link is read label first, then the number, in this order.
  await expect(phones).toHaveText([
    /^Front desk · calls and WhatsApp\s*\+91 96218 50293$/,
    /^Reservations\s*\+91 96218 50294$/,
    /^Reservations\s*\+91 96218 50292$/,
    /^Managing Director\s*\+91 96218 50291$/,
    /^General Manager\s*\+91 72688 95995$/,
  ]);
  await expect(footer.getByRole("link", { name: "General Manager +91 72688 95995" })).toHaveAttribute(
    "href",
    "tel:+917268895995",
  );
  // The label sits above the number, so it is the number that lines up with the phone icon.
  const gm = footer.getByRole("link", { name: /General Manager/ });
  const label = (await gm.getByText("General Manager").boundingBox())!;
  const number = (await gm.getByText("+91 72688 95995").boundingBox())!;
  const icon = (await gm.locator("svg").boundingBox())!;
  expect(label.y + label.height).toBeLessThanOrEqual(number.y + 1);
  expect(Math.abs(icon.y + icon.height / 2 - (number.y + number.height / 2))).toBeLessThan(4);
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

test("the home page leads with what the hotel offers and ends with where it is, from approved data", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A warm welcome in Sarnath");
  // What the hotel offers, without a price: that waits for the Rooms section and /rooms (18 December 2026).
  await expect(page.locator(".hero-lede")).toHaveText(HERO_LEDE);
  await expect(page.locator(".hero-lede")).not.toContainText("₹");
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
  // Services lists only what the hotel has confirmed (17 December 2026): no pool, spa, gym or table tennis.
  const services = page.locator("#services");
  for (const service of ["Triveni Multi-Cuisine Restaurant", "Banquet halls", "Event catering"])
    await expect(services.getByText(service, { exact: true })).toBeVisible();
  for (const unconfirmed of [/pool/i, /\bspa\b/i, /\bgym\b/i, /table tennis/i])
    await expect(services).not.toContainText(unconfirmed);
  await expect(page.getByText("Everything here is for hotel guests")).toHaveCount(0);
  // Sections with nothing approved to show are left out rather than shown empty: no offer is switched on in the
  // seeded data. The gallery shows the hotel's own photos, none of them representative.
  await expect(page.getByRole("heading", { name: "Current offers" })).toHaveCount(0);
  await expect(page.locator("#gallery img")).toHaveCount(9);
  await expect(page.locator("#gallery")).not.toContainText("Representative photo");
});

test("the home gallery's viewer moves with the keyboard and returns focus", async ({ page }) => {
  await page.goto("/");
  const first = page.locator("#gallery").getByRole("button").first();
  await first.click();
  const viewer = page.getByRole("dialog", { name: "Hotel photo viewer" });
  await expect(viewer).toContainText("Photo 1 of 9");
  await page.keyboard.press("ArrowRight");
  await expect(viewer).toContainText("Photo 2 of 9");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(viewer).toContainText("Photo 9 of 9", { timeout: 2000 });
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(first).toBeFocused();
  // The thumbnails jump straight to a photo and mark the one showing.
  await first.click();
  const second = viewer.getByRole("button", { name: /^Photo 2:/ });
  await second.click();
  await expect(viewer).toContainText("Photo 2 of 9");
  await expect(second).toHaveAttribute("aria-current", "true");
});

test("on a phone the viewer's thumbnails can all be reached, and the one showing scrolls into view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("#gallery").getByRole("button").first().click();
  const viewer = page.getByRole("dialog", { name: "Hotel photo viewer" });
  const thumbs = viewer.getByRole("list", { name: "All photos" });
  await expect(viewer).toContainText("Photo 1 of 9");
  const inStrip = async (name: RegExp) => {
    const strip = (await thumbs.boundingBox())!;
    const thumb = (await viewer.getByRole("button", { name }).boundingBox())!;
    return thumb.x >= strip.x - 1 && thumb.x + thumb.width <= strip.x + strip.width + 1;
  };
  expect(await inStrip(/^Photo 1:/)).toBe(true);
  await page.keyboard.press("ArrowLeft");
  await expect(viewer).toContainText("Photo 9 of 9");
  await expect.poll(() => inStrip(/^Photo 9:/)).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect(viewer).toContainText("Photo 1 of 9");
  await expect.poll(() => inStrip(/^Photo 1:/)).toBe(true);
});

test("the dates bar opens the request form with the dates and guests filled in", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("form", { name: "Your dates" });
  await bar.getByLabel("Guests").selectOption("3");
  await bar.getByRole("button", { name: "See rates" }).click();
  await expect(page).toHaveURL(/\/book\?checkin=&checkout=&guests=3&rooms=1$/);
});

test("the dates bar asks how many rooms, from 1 to 10, and passes it on", async ({ page }) => {
  await page.goto("/");
  const rooms = page.getByRole("form", { name: "Your dates" }).getByLabel("Rooms");
  await expect(rooms.locator("option")).toHaveText(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  await expect(rooms).toHaveValue("1");
  await rooms.selectOption("2");
  await page.getByRole("button", { name: "See rates" }).click();
  await expect(page).toHaveURL(/&guests=2&rooms=2$/);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the dates bar still sends the guest to the request form with their choices", async ({ page }) => {
    await page.goto("/");
    const bar = page.getByRole("form", { name: "Your dates" });
    await bar.getByLabel("Rooms").selectOption("3");
    await bar.getByRole("button", { name: "See rates" }).click();
    await expect(page).toHaveURL(/\/book\?checkin=&checkout=&guests=2&rooms=3$/);
  });
  test("the hero shows the welcome and the dates panel", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".hero-lede")).toBeVisible();
    await expect(page.getByRole("form", { name: "Your dates" })).toBeVisible();
  });
});

test("the site opens in the light theme even on a device set to dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "Use dark theme" }).first()).toBeAttached();
});

test("in the dark theme the dates panel keeps a visible edge", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/");
  const edge = await page.getByRole("form", { name: "Your dates" }).evaluate(el => getComputedStyle(el).borderTopColor);
  expect(edge).not.toBe("rgba(0, 0, 0, 0)");
});

/** The home hero, and the box of a part of it (its photo layer is `.hero-photo`). */
const hero = (page: Page) => page.locator('section[aria-labelledby="hero-title"]');
const boxOf = async (page: Page, selector: string) => {
  const box = await hero(page).locator(selector).first().boundingBox({ timeout: 5_000 });
  expect(box, selector).not.toBeNull();
  return box!;
};
const NIGHT_INK = "rgb(247, 244, 238)";

test("the hero opens on the hotel's night photo, the welcome on its left and the dates panel at its foot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  // The photo starts at the very top, under the navbar, and fills the first screen.
  expect((await boxOf(page, ":scope")).y).toBe(0);
  const photo = await boxOf(page, ".hero-photo");
  expect(photo.width).toBeGreaterThanOrEqual(1280);
  expect(photo.height).toBeGreaterThanOrEqual(800);
  await expect(hero(page).getByRole("img", { name: /^Hotel Ganga Imperial at night/ })).toBeVisible();
  // The navbar lies over it, clear, in night ink (the home page's overlay mode).
  await expect(page.locator("header.site-header a[href='/']").first()).toHaveCSS("color", NIGHT_INK);
  // The welcome: left of centre, below the navbar.
  await expect(hero(page).getByText("Varanasi, Uttar Pradesh", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A warm welcome in Sarnath");
  await expect(page.locator(".hero-lede")).toHaveText(HERO_LEDE);
  const heading = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  expect(heading.x + heading.width / 2).toBeLessThan(640);
  expect(heading.y).toBeGreaterThanOrEqual(88);
  await expect(hero(page).getByRole("link", { name: "Explore our rooms" })).toHaveAttribute("href", "/rooms");
  await expect(hero(page).getByRole("link", { name: "Plan a banquet" })).toHaveAttribute("href", "/banquet");
  // The panel: fully on the first screen, below the welcome, sharing its left edge.
  const form = page.getByRole("form", { name: "Your dates" });
  await expect(form).toBeInViewport({ ratio: 1 });
  const panel = (await form.boundingBox())!;
  expect(panel.y).toBeGreaterThan(heading.y + heading.height);
  expect(Math.abs(panel.x - heading.x)).toBeLessThanOrEqual(2);
  // The collage and the walk are gone.
  await expect(hero(page).locator("figcaption")).toHaveCount(0);
  await expect(hero(page).getByRole("link", { name: "Compare our rooms" })).toHaveCount(0);
});

test("on a phone the photo fills the screen above the phone bar and the dates panel follows it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const welcome = await boxOf(page, ".hero-welcome");
  const bar = (await page.getByRole("navigation", { name: "Contact us" }).boundingBox())!.height;
  expect(welcome.y).toBe(0);
  expect(Math.abs(welcome.height - (844 - bar))).toBeLessThanOrEqual(2);
  expect(Math.abs((await boxOf(page, ".hero-photo")).height - welcome.height)).toBeLessThanOrEqual(1);
  const actions = await boxOf(page, ".hero-actions");
  expect(actions.y + actions.height).toBeLessThanOrEqual(welcome.y + welcome.height);
  const form = (await page.getByRole("form", { name: "Your dates" }).boundingBox())!;
  expect(form.y).toBeGreaterThanOrEqual(welcome.y + welcome.height);
});

// Short windows, a large browser font, a phone held sideways (the plan's Review Focus 1).
for (const [name, viewport, font] of [
  ["a short laptop window", { width: 1366, height: 657 }, ""],
  ["a 150% browser font", { width: 1024, height: 768 }, "150%"],
  ["a phone held sideways", { width: 844, height: 390 }, ""],
] as const) {
  test(`on ${name} the welcome never slides under the navbar or into the dates panel`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    if (font) await page.addStyleTag({ content: `html { font-size: ${font} }` });
    const top = parseFloat(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--header-top-h")),
    );
    const place = (await hero(page).getByText("Varanasi, Uttar Pradesh", { exact: true }).boundingBox())!;
    expect(place.y).toBeGreaterThanOrEqual(top);
    const actions = await boxOf(page, ".hero-actions");
    const form = (await page.getByRole("form", { name: "Your dates" }).boundingBox())!;
    expect(actions.y + actions.height).toBeLessThanOrEqual(form.y);
    // The light text never leaves the photo.
    const photo = await boxOf(page, ".hero-photo");
    expect(actions.y + actions.height).toBeLessThanOrEqual(photo.y + photo.height);
  });
}

type Box = { x: number; y: number; width: number; height: number };
/** Relative luminance (WCAG) of an sRGB colour given as bytes. */
const luminance = ([r, g, b]: number[]) => {
  const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
/**
 * The 95th-percentile luminance of what is drawn in `box`: a screenshot decoded in a blank page (outside the site's
 * CSP), so a few lamp pixels don't decide it but any bright patch does.
 */
async function backgroundLuminance(page: Page, box: Box): Promise<number> {
  const png = await page.screenshot({ clip: box });
  const scratch = await page.context().newPage();
  const levels = await scratch.evaluate(async bytes => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    return Array.from(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data);
  }, Array.from(png));
  await scratch.close();
  const values: number[] = [];
  for (let i = 0; i < levels.length; i += 4) values.push(luminance(levels.slice(i, i + 3)));
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length * 0.95)];
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
  { width: 390, height: 844 },
  // Phones of other heights: the welcome's text starts at 40–75% of the photo's height.
  { width: 360, height: 740 },
  { width: 430, height: 932 },
]) {
  test(`at ${viewport.width}px every text over the photo keeps AA contrast`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(hero(page).getByRole("img", { name: /^Hotel Ganga Imperial at night/ })).toHaveJSProperty(
      "complete",
      true,
    );
    const parts = [
      ["the place line", hero(page).getByText("Varanasi, Uttar Pradesh", { exact: true }), 4.5],
      ["the heading's first line", hero(page).locator(".hero-line > span").nth(0), 3],
      ["the heading's second line", hero(page).locator(".hero-line > span").nth(1), 3],
      ["the lede", page.locator(".hero-lede"), 4.5],
      ["Explore our rooms", hero(page).getByRole("link", { name: "Explore our rooms" }), 4.5],
      ["Plan a banquet", hero(page).getByRole("link", { name: "Plan a banquet" }), 4.5],
    ] as const;
    const measured = [];
    for (const [name, part, min] of parts) {
      // Any CSS colour (rgb, oklab, color-mix…) to sRGB bytes, through a 1px canvas.
      const rgb = await part.evaluate(el => {
        const ctx = new OffscreenCanvas(1, 1).getContext("2d")!;
        ctx.fillStyle = getComputedStyle(el).color;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
      });
      measured.push({ name, box: (await part.boundingBox())!, text: luminance(rgb), min });
    }
    await page.addStyleTag({
      content: ".hero-welcome * { color: transparent !important; border-color: transparent !important; }",
    });
    for (const { name, box, text, min } of measured) {
      const background = await backgroundLuminance(page, box);
      expect((text + 0.05) / (background + 0.05), name).toBeGreaterThanOrEqual(min);
    }
  });
}

test("keyboard focus moves from the welcome's links to the dates panel and stays visible over the photo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const explore = hero(page).getByRole("link", { name: "Explore our rooms" });
  for (let i = 0; i < 30 && !(await explore.evaluate(el => el === document.activeElement)); i++)
    await page.keyboard.press("Tab");
  await expect(explore).toBeFocused();
  await expect(explore).not.toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  await expect(hero(page).getByRole("link", { name: "Plan a banquet" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("form", { name: "Your dates" }).getByLabel("Check-in")).toBeFocused();
});

test("printing the home page prints the welcome in dark ink, without the photo", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  await page.goto("/");
  await expect(hero(page).locator(".hero-photo")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", "rgb(0, 0, 0)");
  // --champagne-deep (#6f5536), the champagne that stays readable on paper.
  await expect(hero(page).locator(".hero-line > span").nth(1)).toHaveCSS("color", "rgb(111, 85, 54)");
  expect((await boxOf(page, ":scope")).height).toBeLessThan(page.viewportSize()!.height * 2);
});

/** The animations playing inside the hero; `time` is true for the time-based ones (not scroll-linked). */
const heroAnimations = (page: Page) =>
  page.evaluate(() => {
    const section = document.querySelector('section[aria-labelledby="hero-title"]')!;
    return document
      .getAnimations()
      .filter(a => a.effect instanceof KeyframeEffect && section.contains(a.effect.target as Node))
      .map(a => ({
        name: a instanceof CSSAnimation ? a.animationName : "",
        time: a.timeline === document.timeline,
        state: a.playState,
        iterations: (a.effect as KeyframeEffect).getComputedTiming().iterations,
      }));
  });

/** The hero's slow ones, which run on after the entrance: the photo's push-in and the scroll cue's three drops. */
const SLOW = ["m-push", "m-cue-drop"];

test("the hero's entrance plays once and settles, with nothing looping", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const running = (await heroAnimations(page)).filter(a => a.time);
  expect(running.length).toBeGreaterThan(0);
  expect(running.every(a => a.iterations !== Infinity)).toBe(true);
  // The entrance waits for the opening (about a second), then settles within about two and a half.
  await page.waitForTimeout(4000);
  const settled = (await heroAnimations(page)).filter(a => a.time && !SLOW.includes(a.name));
  expect(settled.every(a => a.state === "finished")).toBe(true);
  for (const part of [".hero-line > span", ".hero-lede", ".hero-actions > *", "form"])
    await expect(hero(page).locator(part).first()).toHaveCSS("opacity", "1");
});

test("with reduced motion every part of the hero shows at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect((await heroAnimations(page)).filter(a => a.time && a.state === "running")).toHaveLength(0);
  await expect(hero(page).locator(".hero-line > span").nth(1)).toHaveCSS("transform", "none");
});

test("scrolling moves the photo more slowly than the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const shift = () => page.locator(".hero-parallax").evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42);
  const before = await shift();
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
  expect(await shift()).toBeGreaterThan(before);
});

test("the scroll cue shows only on wide screens, hidden from assistive technology", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const cue = hero(page).locator(".hero-cue");
  await expect(cue).toBeVisible();
  await expect(cue).toHaveAttribute("aria-hidden", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(cue).toBeHidden();
});

test("the home page opens with the hotel's name, which lifts away without ever taking a click", async ({ page }) => {
  await page.goto("/");
  const intro = page.locator("#site-intro");
  await expect(intro).toHaveAttribute("aria-hidden", "true");
  await expect(intro).toHaveCSS("pointer-events", "none");
  // The hero's buttons work while it plays.
  await hero(page).getByRole("link", { name: "Explore our rooms" }).click();
  await expect(page).toHaveURL(/\/rooms$/);
});

test("the opening is gone once it has played, and isn't there with reduced motion", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#site-intro")).toBeHidden({ timeout: 4000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("#site-intro")).toBeHidden();
});

test("coming back to the home page by a link doesn't play the opening again", async ({ page }) => {
  await page.goto("/rooms");
  await page.getByRole("link", { name: /^Hotel Ganga Imperial, .*home$/ }).click();
  await expect(hero(page)).toBeVisible();
  await expect(page.locator("#site-intro")).toHaveCount(0);
});

test("a heading rises word by word as it is revealed, then is plain text again", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const heading = page.locator("#rooms h2").first();
  await heading.evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 400 }));
  await expect(heading.locator(".m-word")).toHaveCount(4);
  await expect(heading).toHaveText("Four ways to stay");
  await expect(heading.locator(".m-word")).toHaveCount(0, { timeout: 5000 });
  expect(await heading.innerHTML()).toBe("Four ways to stay");
});

test("Back to top returns to the top of the page and puts focus on the navbar", async ({ page }) => {
  await page.goto("/privacy");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.getByRole("button", { name: "Back to top" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBe(0);
  await expect(page.getByRole("link", { name: /^Hotel Ganga Imperial, .*home$/ })).toBeFocused();
});

test("the home page lists the rooms as /rooms does: the filter bar, then a row per room", async ({ page }) => {
  // The user's call (19 December 2026): the section after the hero is the same editorial list as /rooms.
  await page.goto("/");
  const section = page.locator("#rooms");
  await expect(section.getByRole("heading", { level: 2, name: "Four ways to stay" })).toBeVisible();
  await expect(section.getByRole("region", { name: "Filter the rooms" })).toContainText("4 room types");
  const rows = section.getByRole("article");
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toHaveAccessibleName("Deluxe Room");
  await expect(rows.first().locator(".room-tagline")).toHaveText("Quiet comfort for work and rest");
  await expect(rows.first().getByRole("link", { name: /^Explore the room/ })).toHaveAttribute(
    "href",
    "/rooms/deluxe-room",
  );
  await expect(rows.first().getByRole("link", { name: /^or request it now/ })).toHaveAttribute(
    "href",
    "/book?room=deluxe-room",
  );
});

test("a line closes the home page's rooms, midway between the last room and Services", async ({ page }) => {
  // The user's call (19 December 2026): a rule between the rooms and the Services section.
  await page.goto("/");
  const line = page.locator('#rooms [data-slot="separator"]');
  await expect(line).toHaveCount(1);
  const box = async (selector: string) =>
    page.locator(selector).evaluate(el => {
      const r = el.getBoundingClientRect();
      return { top: r.top + scrollY, bottom: r.bottom + scrollY };
    });
  const note = await box("#rooms p:has-text('Rates are indicative')");
  const rule = await box('#rooms [data-slot="separator"]');
  const services = await box("#services h2");
  expect(rule.top).toBeGreaterThan(note.bottom);
  expect(rule.bottom).toBeLessThan(services.top);
  // The section ends at the line, so the sticky filter bar lets go there.
  const section = await box("#rooms");
  expect(section.bottom - rule.bottom).toBeLessThanOrEqual(1);
});

test("room cards show each room's inclusions and its one rate, with the hotel's own photos", async ({ page }) => {
  await page.goto("/rooms");
  const deluxe = page.getByRole("article", { name: "Deluxe Room" });
  // The first four of its five inclusions (the city view went on 17 December 2026, unconfirmed) on one line, as in
  // the mockup; the fifth is a link away, on the room's page.
  await expect(deluxe.getByRole("listitem").filter({ hasText: "Work desk" })).toBeVisible();
  await expect(deluxe.getByRole("listitem").filter({ hasText: "City view" })).toHaveCount(0);
  await expect(deluxe.getByRole("link", { name: "+1 more in the Deluxe Room" })).toHaveAttribute(
    "href",
    "/rooms/deluxe-room#included",
  );
  await expect(deluxe.locator(".room-rate")).toContainText("₹4,000");
  await expect(deluxe.locator(".room-rate")).toContainText("per night + GST");
  await expect(deluxe.locator(".room-rate")).not.toContainText("%"); // no GST rate, as the hotel asked
  await expect(deluxe.locator(".room-rate")).not.toContainText(/single|double/);
  await expect(page.getByText("Representative photo")).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Family Room" }).getByText("Example rate")).toHaveCount(0);
  // The Suite's own inclusions, without the butler service the hotel hasn't confirmed (17 December 2026).
  const suite = page.getByRole("article", { name: "Suite" });
  await expect(suite.getByRole("listitem").filter({ hasText: "Welcome drink" })).toBeVisible();
  await expect(suite.getByRole("listitem").filter({ hasText: "Butler service" })).toHaveCount(0);
  await expect(suite.locator(".room-tagline")).toHaveText("A living room of your own");
  // No room has an approved size, bed or occupancy yet, so there is nothing to compare beyond the rate.
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("the rooms page opens on the Deluxe Room photo under the clear navbar", async ({ page }) => {
  await page.goto("/rooms");
  const hero = page.locator(".rooms-hero");
  await expect(hero.locator("img").first()).toHaveAttribute("src", /room-deluxe/);
  await expect(page.locator(".site-header .header-surface")).toHaveCSS("opacity", "0");
  expect((await hero.boundingBox())!.y).toBe(0);
  // The opening line comes from the rooms: how many, and the most and least affordable.
  await expect(hero).toContainText("Four room types in Sarnath, from the Deluxe Room to the Suite.");
  await expect(hero.getByRole("link", { name: "See the rooms" })).toHaveAttribute("href", "#rooms");
});

test("rooms filters narrow and sort the list, and clear brings every room back", async ({ page }) => {
  await page.goto("/rooms");
  const rows = page.locator("#rooms").getByRole("article");
  const bar = page.getByRole("region", { name: "Filter the rooms" });
  await expect(rows).toHaveCount(4);
  await expect(bar).toContainText("4 room types");
  // No "Includes" filter: each room lists only some of what it has (the Premium Room "includes everything in the
  // Deluxe Room"), so filtering by them would tell guests a room lacks what it may well have.
  await expect(bar.getByRole("button", { name: /^Includes/ })).toHaveCount(0);

  await bar.getByRole("button", { name: /^Sort/ }).click();
  await page.getByRole("radio", { name: "Price: high to low" }).check();
  await page.keyboard.press("Escape");
  await expect(rows.first()).toHaveAccessibleName("Suite");
  await expect(bar.getByRole("button", { name: /^Sort/ })).toContainText("high to low");

  await bar.getByRole("button", { name: /^Price/ }).click();
  const slider = page.getByRole("slider", { name: "Highest nightly rate" });
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAccessibleName("Deluxe Room");
  await expect(bar).toContainText("1 of 4 room types");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(bar.getByRole("button", { name: /^Price/ })).toContainText("up to ₹4,000");

  await bar.getByRole("button", { name: "Clear" }).click();
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toHaveAccessibleName("Deluxe Room");
  await expect(bar.getByRole("button", { name: "Clear" })).toHaveCount(0);
});

test("a room page's photo drifts as the page scrolls", async ({ page }) => {
  // .m-parallax follows the page's scroll (a view() timeline). Its frame must clip without being a scroll container
  // (overflow: clip, not hidden), or the timeline tracks the frame and the photo never moves.
  await page.goto("/rooms/premium-room");
  const photo = page.locator(".room-detail-photo img");
  const at = async (y: number) => {
    await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), y);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    return photo.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42);
  };
  const top = await at(0);
  const lower = await at(300);
  expect(Math.abs(lower - top)).toBeGreaterThan(5);
});

test("a room page has its facts, inclusions and other rooms, and no unapproved facts", async ({ page }) => {
  await page.goto("/rooms/premium-room");
  await expect(page).toHaveTitle("Premium Room in Sarnath, Varanasi | Hotel Ganga Imperial");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Rooms");
  await expect(page.getByRole("heading", { name: "In the room" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Room facts" })).toHaveCount(0);
  // The Premium Room has its own photo, never the Deluxe Room's.
  await expect(page.locator(".room-detail-photo img")).toHaveAttribute("src", /room-premium/);
  const others = page.getByRole("region", { name: "Other rooms" });
  await expect(others.getByRole("link", { name: /Deluxe Room/ })).toHaveAttribute("href", "/rooms/deluxe-room");
  await expect(others.getByRole("link", { name: /Premium Room/ })).toHaveCount(0);
  // Its address while it was called the Superior Room still leads here.
  await page.goto("/rooms/superior-room");
  await expect(page).toHaveURL(/\/rooms\/premium-room$/);
});

test("the Suite's gallery shows both photos and opens the viewer", async ({ page }) => {
  await page.goto("/rooms/suite");
  await expect(page.locator(".room-gallery img")).toHaveCount(2);
  const all = page.getByRole("button", { name: "View all 2 photos" });
  await all.click();
  const viewer = page.getByRole("dialog", { name: "Suite photo viewer" });
  await expect(viewer).toContainText("Suite bedroom. Photo 1 of 2");
  await page.keyboard.press("ArrowRight");
  await expect(viewer).toContainText("Suite sitting area. Photo 2 of 2");
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(all).toBeFocused();
  // A room with one photo shows it alone, with nothing to page through.
  await page.goto("/rooms/deluxe-room");
  await expect(page.locator(".room-gallery img")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /View all/ })).toHaveCount(0);
});

test("the request panel estimates the room charge and hands the stay to /book", async ({ page }) => {
  await page.goto("/rooms/deluxe-room");
  const panel = page.getByRole("form", { name: "Request this room" });
  await expect(panel).toContainText("Choose your dates to see an estimate for your stay.");
  await panel.getByLabel("Check-in").fill(hotelDate(40));
  await panel.getByLabel("Check-out").fill(hotelDate(42));
  const estimate = panel.locator(".room-estimate");
  await expect(estimate).toContainText("2 nights");
  await expect(estimate).toContainText("₹8,000");
  await expect(estimate).toContainText("+ GST");
  await expect(panel).not.toContainText("%"); // no GST rate, as the hotel asked
  // More rooms than guests is not a stay: guests rise with the rooms.
  await panel.getByRole("button", { name: "More rooms" }).click();
  await panel.getByRole("button", { name: "More rooms" }).click();
  await expect(panel.locator('input[name="rooms"]')).toHaveValue("3");
  await expect(panel.locator('input[name="guests"]')).toHaveValue("3");
  await expect(estimate).toContainText("₹24,000");
  await panel.getByRole("button", { name: "Request this room" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/book\\?room=deluxe-room&checkin=${hotelDate(40)}&checkout=${hotelDate(42)}&guests=3&rooms=3$`),
  );
  await expect(page.getByLabel("Check-in")).toHaveValue(hotelDate(40));
  await expect(page.getByLabel("Check-out")).toHaveValue(hotelDate(42));
  await expect(page.getByLabel("Number of guests", { exact: true })).toHaveValue("3");
});

test("a check-out before check-in disables the room request", async ({ page }) => {
  await page.goto("/rooms/deluxe-room");
  const panel = page.getByRole("form", { name: "Request this room" });
  await panel.getByLabel("Check-in").fill(hotelDate(42));
  // Check-out is suggested one night on.
  await expect(panel.getByLabel("Check-out")).toHaveValue(hotelDate(43));
  await panel.getByLabel("Check-out").fill(hotelDate(40));
  await expect(panel).toContainText("Check-out must be after check-in.");
  await expect(panel.getByRole("button", { name: "Request this room" })).toBeDisabled();
  await expect(panel.locator(".room-estimate")).toHaveCount(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the room panel still sends the stay to /book", async ({ page }) => {
    await page.goto("/rooms/deluxe-room");
    const panel = page.getByRole("form", { name: "Request this room" });
    await panel.getByLabel("Check-in").fill(hotelDate(40));
    await panel.getByLabel("Check-out").fill(hotelDate(42));
    await panel.getByRole("button", { name: "Request this room" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/book\\?room=deluxe-room&checkin=${hotelDate(40)}&checkout=${hotelDate(42)}&guests=2&rooms=1$`),
    );
  });
});

test("dining labels example prices and shows the opening hours", async ({ page }) => {
  await page.goto("/dining");
  await expect(page.getByRole("heading", { name: "Menu and prices" })).toBeVisible();
  const breakfast = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Breakfast Buffet" }) });
  await expect(breakfast.getByText("Example price")).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: "Opening hours" }).first()).toBeVisible();
});

test("dining opens on the restaurant's name and its hours, and the table panel hands the date and guests to /book", async ({
  page,
}) => {
  await page.goto("/dining");
  const opening = page.getByRole("region", { name: "Triveni Multi-Cuisine Restaurant" });
  await expect(opening.getByRole("term")).toHaveText("Opening hours");
  await expect(opening.getByRole("definition")).toHaveText("6 am – 10:30 pm");
  const panel = page.getByRole("form", { name: "Request a table" });
  await panel.getByLabel("Date").fill(hotelDate(30));
  await panel.getByRole("button", { name: "More guests" }).click();
  await expect(panel.locator('input[name="guests"]')).toHaveValue("3");
  await panel.getByRole("button", { name: "Request a table" }).click();
  await expect(page).toHaveURL(new RegExp(`/book\\?type=dining&checkin=${hotelDate(30)}&guests=3$`));
  await expect(page.locator("#arrival")).toHaveValue(hotelDate(30));
  await expect(page.getByLabel("Number of guests", { exact: true })).toHaveValue("3");
});

test("a date in the past holds the table request back", async ({ page }) => {
  await page.goto("/dining");
  const panel = page.getByRole("form", { name: "Request a table" });
  await panel.getByLabel("Date").fill(hotelDate(-2));
  await expect(panel).toContainText("Please choose a date from today onwards.");
  await expect(panel.getByRole("button", { name: "Request a table" })).toBeDisabled();
});

test("/dining names both places under its opening and previews Re-Treat Bar, which has its own page", async ({
  page,
}) => {
  await page.goto("/dining");
  const places = page.getByRole("navigation", { name: "Dining at Hotel Ganga Imperial" });
  const restaurant = places.getByRole("link", { name: /Triveni Multi-Cuisine Restaurant/ });
  await expect(restaurant).toHaveAttribute("aria-current", "page");
  await expect(restaurant).toContainText("Open 6 am – 10:30 pm");
  const toBar = places.getByRole("link", { name: /Re-Treat Bar/ });
  await expect(toBar).toHaveAttribute("href", "/dining/bar");
  await expect(toBar).not.toHaveAttribute("aria-current", /.*/);
  await expect(toBar).toContainText("Open 2 pm – 11 pm");
  // The open tab is plain to see: the page's own colour and a champagne bar on top, which the other tab never gets,
  // not even on hover.
  const look = (tab: typeof toBar) =>
    tab.evaluate(el => ({
      background: getComputedStyle(el).backgroundColor,
      bar: (() => {
        const line = el.querySelector("[data-tab-line]");
        return line ? getComputedStyle(line).backgroundColor : "rgba(0, 0, 0, 0)";
      })(),
    }));
  const open = await look(restaurant);
  expect(open.bar).not.toBe("rgba(0, 0, 0, 0)");
  expect((await look(toBar)).background).not.toBe(open.background);
  await toBar.hover();
  await expect.poll(async () => (await look(toBar)).bar).toBe("rgba(0, 0, 0, 0)");
  await expect(restaurant).toContainText("You are here");
  await expect(toBar).toContainText("Visit the bar");
  // After the menu, a preview of the bar with its hours leads to the bar's page.
  const preview = page.getByRole("region", { name: "Re-Treat Bar" });
  await expect(preview.getByRole("definition")).toHaveText("2 pm – 11 pm");
  await preview.getByRole("link", { name: "Visit Re-Treat Bar" }).click();

  // The preview's button opens the bar's page at its top, on its opening, which has no breadcrumb.
  await expect(page).toHaveURL(/\/dining\/bar$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Re-Treat Bar");
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("link", { name: "Dining" }).first()).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(places.getByRole("link", { name: /Re-Treat Bar/ })).toHaveAttribute("aria-current", "page");
  await expect(places.getByRole("link", { name: /Triveni/ })).toHaveAttribute("href", "/dining");
  const visit = page.getByRole("region", { name: "Visit the bar" });
  await expect(visit.getByRole("definition")).toHaveText("2 pm – 11 pm");
  await expect(visit.getByRole("link", { name: "Call us" })).toHaveAttribute("href", "tel:+919621850293");
  await expect(visit.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/919621850293\?text=.*Re-Treat%20Bar/,
  );
  // A bar takes no table requests, and until staff list drinks the page says to ask us.
  await expect(visit.getByRole("form")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ask us about the drinks" })).toBeVisible();

  await page.goto("/");
  const dining = page.locator("#dining");
  await expect(dining.getByRole("link", { name: "Re-Treat Bar" })).toHaveAttribute("href", "/dining/bar");
  await expect(dining.getByRole("term")).toHaveText(["Restaurant", "Re-Treat Bar"]);
  await expect(dining.getByRole("definition")).toHaveText(["6 am – 10:30 pm", "2 pm – 11 pm"]);
});

test("switching between the restaurant and bar tabs changes the page in place, without a reload or a jump", async ({
  page,
}) => {
  await page.goto("/dining");
  const tabs = page.getByRole("navigation", { name: "Dining at Hotel Ganga Imperial" });
  await page.evaluate(() => window.scrollTo(0, 300));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(300);
  // Mark the document, the navbar and the opening's heading: a reload or a rebuilt page would lose the marks.
  await page.evaluate(() => {
    (window as unknown as { tabMark: string }).tabMark = "kept";
    document.querySelector("header")!.dataset.tabMark = "kept";
    document.querySelector("h1")!.dataset.tabMark = "kept";
  });
  const tabsTop = () => tabs.evaluate(el => Math.round(el.getBoundingClientRect().top));
  const where = await tabsTop();
  const kept = () =>
    page.evaluate(() => [
      (window as unknown as { tabMark?: string }).tabMark,
      document.querySelector("header")?.dataset.tabMark,
      document.querySelector("h1")?.dataset.tabMark,
    ]);

  for (const [tab, url, heading] of [
    [/Re-Treat Bar/, /\/dining\/bar$/, "Re-Treat Bar"],
    [/Triveni/, /\/dining$/, "Triveni Multi-Cuisine Restaurant"],
  ] as const) {
    await tabs.getByRole("link", { name: tab }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(tabs.getByRole("link", { name: tab })).toHaveAttribute("aria-current", "page");
    expect(await kept()).toEqual(["kept", "kept", "kept"]);
    expect(await page.evaluate(() => scrollY)).toBe(300);
    // The tabs stay where they were, give or take the difference in the two openings' heights (their words differ).
    expect(Math.abs((await tabsTop()) - where)).toBeLessThan(24);
  }
});

test("on a phone, the phone bar's WhatsApp message follows the dining tab that is open", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dining");
  const whatsapp = page.getByRole("navigation", { name: "Contact us" }).getByRole("link", { name: /WhatsApp/ });
  await expect(whatsapp).toHaveAttribute("href", /text=.*request%20a%20table%20at%20Triveni/);
  await page
    .getByRole("navigation", { name: "Dining at Hotel Ganga Imperial" })
    .getByRole("link", { name: /Re-Treat/ })
    .click();
  await expect(page).toHaveURL(/\/dining\/bar$/);
  await expect(whatsapp).toHaveAttribute("href", /text=.*ask%20about%20Re-Treat%20Bar/);
});

test("a drink staff add for Re-Treat Bar is listed on the bar's page, not on the restaurant's menu", async ({
  page,
}) => {
  await signIn(page);
  const name = uniqueGuest("E2E Lime soda");
  const added = await page.request.post("/api/dining", {
    data: { name, category: "bar", price: "₹150", description: "Sweet or salted." },
  });
  expect(added.status(), await added.text()).toBe(201);
  const drink = ((await added.json()) as { item: { id: string } }).item;
  try {
    await page.goto("/dining/bar");
    const drinks = page.getByRole("region", { name: "Drinks and prices" });
    const row = drinks.getByRole("listitem").filter({ has: page.getByRole("heading", { name }) });
    await expect(row).toContainText("₹150");
    await expect(row).toContainText("+ GST");
    await page.getByRole("link", { name: "See the drinks" }).click();
    await expect(page).toHaveURL(/\/dining\/bar#drinks$/);
    await page.goto("/dining");
    await expect(page.getByRole("heading", { name })).toHaveCount(0);
  } finally {
    expect((await page.request.delete("/api/dining?id=" + drink.id)).status()).toBe(200);
  }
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
