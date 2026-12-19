import { expect, test, type Locator, type Page } from "@playwright/test";

/** The one navbar: the same items, in the same order, on every guest page. */
const LINKS = ["Rooms", "Services", "Dining", "Banquet", "Contact"];

/** The wordmark: its name is the hotel, its tagline, and "home". */
const WORDMARK = /^Hotel Ganga Imperial, Grandeur by the Ganges, home$/;

/** How far the underline under a link (its `::after`) is drawn: "0" at rest, "1" when shown. */
const scaleX = (link: Locator) => link.evaluate(el => getComputedStyle(el, "::after").scale.split(" ")[0]);

/** Scrolls the page 400px at once and waits for the bar to take its scrolled state. */
async function scrollDown(page: Page) {
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  await expect(page.locator(".site-header")).toHaveClass(/is-scrolled/);
}

/** The bottom edge of the bar's background: what the guest sees as the bar's height. */
async function surfaceBottom(page: Page) {
  const box = (await page.locator(".site-header .header-surface").boundingBox())!;
  return box.y + box.height;
}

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
    "/banquet",
    "/banquet/halls/trisul",
    "/banquet/packages",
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
    [1280, "/banquet", "Plan your banquet"],
    [1216, "/banquet", "Plan your banquet"],
    [1216, "/banquet/halls/trisul", "Enquire about this hall"],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    const brand = (await page.getByRole("link", { name: WORDMARK }).boundingBox())!;
    const cta = (await page.getByRole("banner").getByRole("link", { name: label, exact: true }).boundingBox())!;
    const nav = (await menu(page).getByRole("list").first().boundingBox())!;
    expect(brand.x, `${width}px: brand at the left edge`).toBeLessThanOrEqual(40);
    expect(cta.x + cta.width, `${width}px: button at the right edge`).toBeGreaterThanOrEqual(width - 40 - 1);
    expect(cta.x + cta.width, `${width}px: button inside the screen`).toBeLessThanOrEqual(width - 20);
    const before = nav.x - (brand.x + brand.width);
    const after = cta.x - (nav.x + nav.width);
    expect(Math.abs(before - after), `${width}px: links midway (${before} vs ${after})`).toBeLessThanOrEqual(4);
  }
});

test("the Rooms dropdown lists each room with its rate, and all rooms", async ({ page }) => {
  await page.goto("/");
  await menu(page).getByRole("button", { name: "Rooms" }).click();
  await expect(menu(page).getByRole("link", { name: /All rooms and rates/ })).toHaveAttribute("href", "/rooms");
  const deluxe = menu(page).getByRole("link", { name: /Deluxe Room/ });
  await expect(deluxe).toHaveAttribute("href", "/rooms/deluxe-room");
  await expect(deluxe).toContainText("from ₹4,000");
  await expect(menu(page)).toContainText(
    "Rates are indicative, per night, plus GST. We confirm your room and rate when we reply.",
  );
});

test("the Banquet dropdown lists the halls, packages and the overview", async ({ page }) => {
  await page.goto("/");
  await menu(page).getByRole("button", { name: "Banquet" }).click();
  const hall = menu(page).getByRole("link", { name: /Trisul/ });
  await expect(hall).toHaveAttribute("href", "/banquet/halls/trisul");
  await expect(hall).toContainText("Up to 300 guests");
  await expect(menu(page).getByRole("link", { name: /packages/i })).toHaveAttribute("href", "/banquet/packages");
  await expect(menu(page).getByRole("link", { name: /^Banquet Halls for/ })).toHaveAttribute("href", "/banquet");
});

test("a dropdown closes with Escape and gives focus back", async ({ page }) => {
  await page.goto("/");
  const trigger = menu(page).getByRole("button", { name: "Rooms" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu(page).getByRole("link", { name: /All rooms and rates/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page).getByRole("link", { name: /All rooms and rates/ })).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("a dropdown stays open when the mouse rests on it and then clicks", async ({ page }) => {
  await page.goto("/");
  const trigger = menu(page).getByRole("button", { name: "Rooms" });
  await trigger.hover();
  await page.waitForTimeout(500);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(menu(page).getByRole("link", { name: /All rooms and rates/ })).toBeVisible();
});

test("with a larger browser font the links fold before the request button runs off screen", async ({ page }) => {
  for (const width of [1216, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/banquet");
    // The browser's "Large" font setting: everything sized in rem grows by a quarter.
    await page.evaluate(() => (document.documentElement.style.fontSize = "20px"));
    const cta = page.getByRole("banner").getByRole("link", { name: "Plan your banquet", exact: true });
    const box = (await cta.boundingBox())!;
    expect(box.x + box.width, `${width}px: button inside the screen`).toBeLessThanOrEqual(width - 20);
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  }
});

test("the links mark the current section with their underline", async ({ page }) => {
  await page.goto("/banquet/packages");
  await expect(menu(page).getByRole("button", { name: "Banquet" })).toHaveAttribute("aria-current", "page");
  await expect(menu(page).getByRole("link", { name: "Dining" })).toHaveAttribute("href", "/dining");
  await expect(menu(page).getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
  await expect(menu(page).getByRole("link", { name: "Dining" })).not.toHaveAttribute("aria-current", /.*/);
  await expect.poll(() => scaleX(menu(page).getByRole("link", { name: "Dining" }))).toMatch(/^0/);
  expect(await scaleX(menu(page).getByRole("button", { name: "Banquet" }))).not.toMatch(/^0/);
});

test.describe("between 901 and 1215px", () => {
  for (const width of [901, 1024, 1100, 1215]) {
    test(`at ${width}px the links fold into the Menu and every control stays on screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/banquet");
      const open = page.getByRole("button", { name: "Menu" });
      await expect(open).toBeVisible();
      await expect(items(page).first()).toBeHidden();
      const cta = page.getByRole("banner").getByRole("link", { name: "Plan your banquet", exact: true });
      const box = (await cta.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(width - 20);
      await open.click();
      const dialog = page.getByRole("dialog", { name: "Menu" });
      const panel = dialog.getByRole("navigation", { name: "Main menu" });
      await expect(panel.locator(":scope > ul > li > a")).toHaveText([...LINKS, "Policies and FAQs"]);
      if (width === 1024) {
        // Wide enough for two columns: the links on the left, the ways to reach us on the right.
        const links = (await panel.boundingBox())!;
        const call = (await dialog.getByRole("link", { name: /Call/ }).boundingBox())!;
        expect(call.x).toBeGreaterThan(links.x + links.width);
      }
    });
  }
});

test("the reservation button follows the page: a stay, a banquet, a meal, or this room", async ({ page }) => {
  const button = (name: string) => page.getByRole("banner").getByRole("link", { name, exact: true });
  await page.goto("/");
  await expect(button("Request a stay")).toHaveAttribute("href", "/book");
  await page.goto("/banquet");
  await expect(button("Plan your banquet")).toHaveAttribute("href", "/book?type=banquet");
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

test.describe("the bar's two states", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the bar is clear at the top, then ivory and 72px once scrolled, and the page never moves", async ({ page }) => {
    await page.goto("/rooms");
    const header = page.locator(".site-header");
    const surface = header.locator(".header-surface");
    // The page's main content, which has no entrance animation of its own: where it sits in the document.
    const mainTop = () => page.locator("#main").evaluate(el => el.getBoundingClientRect().top + window.scrollY);
    expect((await header.boundingBox())!.height).toBe(88);
    await expect(surface).toHaveCSS("opacity", "0");
    const before = await mainTop();
    await scrollDown(page);
    await expect(surface).toHaveCSS("opacity", "1");
    await expect.poll(() => surfaceBottom(page)).toBe(72);
    expect((await header.boundingBox())!.height).toBe(88);
    expect(await mainTop()).toBe(before);
  });

  test("the scrolled bar leaves the strip under it to the page", async ({ page }) => {
    await page.goto("/rooms");
    await scrollDown(page);
    await expect.poll(() => surfaceBottom(page)).toBe(72);
    for (const x of [60, 720, 1380]) {
      const inHeader = await page.evaluate(x => !!document.elementFromPoint(x, 80)?.closest(".site-header"), x);
      expect(inHeader, `x=${x}, y=80 reaches the page`).toBe(false);
    }
  });

  test("the bar holds only the name, the links and the request button", async ({ page }) => {
    await page.goto("/");
    const banner = page.getByRole("banner");
    await expect(banner.locator('a[href^="tel:"]')).toHaveCount(0);
    await expect(banner.locator('a[href*="wa.me"]')).toHaveCount(0);
    await expect(banner.getByRole("button", { name: /Use (dark|light) theme/ })).toHaveCount(0);
    const request = banner.getByRole("link", { name: "Request a stay", exact: true });
    await expect(request).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });

  test("opened after scrolling, a dropdown hangs from the visible bar", async ({ page }) => {
    await page.goto("/rooms");
    await scrollDown(page);
    await expect.poll(() => surfaceBottom(page)).toBe(72);
    await menu(page).getByRole("button", { name: "Rooms" }).click();
    const panel = page.locator('[data-slot="navigation-menu-viewport"]');
    await expect.poll(async () => (await panel.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(68);
    expect((await panel.boundingBox())!.y).toBeLessThanOrEqual(80);
  });

  test("the dropdowns take the page's colours, their lead cards stay night", async ({ page }) => {
    // A page without a photo under the bar (/rooms opens on one, under the clear overlay bar).
    await page.goto("/guest-information");
    await menu(page).getByRole("button", { name: "Rooms" }).click();
    await expect(menu(page).getByText("Deluxe Room", { exact: true })).toHaveCSS("color", "rgb(27, 33, 52)");
    // The Banquet overview card stays a night card: its small print in the night palette's muted ink.
    await menu(page).getByRole("button", { name: "Banquet" }).click();
    await expect(
      menu(page).getByText("Halls for weddings, receptions and family functions.", { exact: true }),
    ).toHaveCSS("color", "rgb(189, 183, 171)");
  });

  test("over the home photo, the name and tagline change colour with the bar's background, not before it", async ({
    page,
  }) => {
    await page.goto("/");
    // At the top the words are night ink over the photo; once scrolled the ivory background fades in over 450ms. If
    // the words switched at once they would be dark on the photo for a moment, so they fade with the background.
    const colours = await page.evaluate(async () => {
      const header = document.querySelector(".site-header")!;
      const home = header.querySelector<HTMLElement>('a[href="/"]')!;
      const tagline = home.querySelector<HTMLElement>(":scope > span > span:last-of-type")!;
      const read = () => [getComputedStyle(home).color, getComputedStyle(tagline).color];
      const before = read();
      const switched = new Promise<void>(resolve =>
        new MutationObserver((_, observer) => {
          if (!header.classList.contains("is-scrolled")) return;
          observer.disconnect();
          resolve();
        }).observe(header, { attributes: true, attributeFilter: ["class"] }),
      );
      window.scrollTo({ top: 400, behavior: "instant" });
      await switched;
      const start = read();
      await new Promise(done => setTimeout(done, 700));
      return { before, start, end: read() };
    });
    expect(colours.end[0]).not.toBe(colours.before[0]);
    expect(colours.end[1]).not.toBe(colours.before[1]);
    expect(colours.start[0]).not.toBe(colours.end[0]);
    expect(colours.start[1]).not.toBe(colours.end[1]);
  });

  test("once scrolled over a night panel, the tagline still reads at AA", async ({ page }) => {
    await page.goto("/rooms");
    // The scrolled bar is the page colour at 84% (.header-surface): over the footer's night it darkens, and the
    // tagline's bronze must still reach 4.5:1 against what shows through.
    const ratio = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      const rgb = (name: string) =>
        css
          .getPropertyValue(name)
          .trim()
          .match(/[0-9a-f]{2}/gi)!
          .map(h => parseInt(h, 16));
      const night = rgb("--night-deep");
      const behind = rgb("--bg").map((c, i) => c * 0.84 + night[i] * 0.16);
      const lum = (c: number[]) => {
        const [r, g, b] = c.map(v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [hi, lo] = [lum(behind), lum(rgb("--bronze"))];
      return (hi + 0.05) / (lo + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test("moving through the bar by keyboard shows the focus and the underline", async ({ page }) => {
    // A page outside every section, so no link's underline is already drawn.
    await page.goto("/privacy");
    await page.getByRole("link", { name: WORDMARK }).focus();
    await page.keyboard.press("Tab");
    const rooms = menu(page).getByRole("button", { name: "Rooms" });
    await expect(rooms).toBeFocused();
    expect(await rooms.evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe("none");
    await expect.poll(() => scaleX(rooms)).not.toMatch(/^0/);
  });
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
    const wordmark = page.getByRole("link", { name: WORDMARK });
    const words = (s: string) => s.replace(/,/g, "").replace(/\s+/g, " ").trim();
    const shown = words((await wordmark.textContent())!);
    const name = words((await wordmark.getAttribute("aria-label"))!);
    expect(name).toContain(shown);
  });

  test("the full-screen menu opens, keeps focus inside, locks the page and closes with Escape", async ({ page }) => {
    await page.goto("/rooms");
    const open = page.getByRole("button", { name: "Menu" });
    await open.click();
    const dialog = page.getByRole("dialog", { name: "Menu" });
    const panel = dialog.getByRole("navigation", { name: "Main menu" });
    await expect(panel.locator(":scope > ul > li > a")).toHaveText([...LINKS, "Policies and FAQs"]);
    // Focus starts at the top of the menu, not on its last button.
    await expect(panel.getByRole("link", { name: "Rooms", exact: true })).toBeFocused();
    await expect(panel.getByRole("link", { name: "Rooms", exact: true })).toHaveAttribute("aria-current", "page");
    // The whole screen, the room types counted beside Rooms, and the light/dark switch at its foot.
    expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    await expect(dialog.getByText(/^\d+ room types?$/)).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Use (dark|light) theme/ })).toBeVisible();
    await expect(dialog.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+919621850293");
    for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
    expect(await dialog.evaluate(d => d.contains(document.activeElement))).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("in forced colours (Windows High Contrast) the Menu and Close buttons keep their icons", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/rooms");
    // Forced colours repaints backgrounds and drops shadows, so an icon must be drawn with strokes in currentColor.
    const stroked = (button: Locator) =>
      button.evaluate(el => {
        const svg = el.querySelector("svg");
        return !!svg && getComputedStyle(svg).stroke !== "none";
      });
    const open = page.getByRole("button", { name: "Menu" });
    expect(await stroked(open)).toBe(true);
    await open.click();
    expect(await stroked(page.getByRole("dialog", { name: "Menu" }).getByRole("button", { name: "Close menu" }))).toBe(
      true,
    );
  });

  test("the menu's close button closes it and gives focus back", async ({ page }) => {
    await page.goto("/rooms");
    const open = page.getByRole("button", { name: "Menu" });
    await open.click();
    const dialog = page.getByRole("dialog", { name: "Menu" });
    await dialog.getByRole("button", { name: "Close menu" }).click();
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("with reduced motion the menu opens and closes without animating", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/rooms");
    await page.getByRole("button", { name: "Menu" }).click();
    const dialog = page.getByRole("dialog", { name: "Menu" });
    await expect(dialog).toBeVisible();
    // The site's reduced-motion rule zeroes every duration: the panel is simply there.
    const seconds = await dialog.evaluate(el => parseFloat(getComputedStyle(el).animationDuration));
    expect(seconds).toBeLessThan(0.01);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden({ timeout: 100 });
  });

  test("the menu closes when the window grows past 1215px", async ({ page }) => {
    await page.goto("/rooms");
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 844 });
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
  });

  test("on the home page, the dates bar's and the events' own buttons stand in for the bar's request button", async ({
    page,
  }) => {
    await page.goto("/");
    const barRequest = page.getByRole("navigation", { name: "Contact us" }).getByRole("link", {
      name: "Request a stay",
    });
    await expect(barRequest).toBeVisible();
    const seeRates = page.getByRole("button", { name: "See rates" });
    await seeRates.scrollIntoViewIfNeeded();
    await expect(seeRates).toBeInViewport();
    await expect(barRequest).toHaveCount(0);
    const plan = page.getByRole("main").getByRole("link", { name: "Plan your banquet" });
    await plan.scrollIntoViewIfNeeded();
    await expect(plan).toBeInViewport();
    await expect(barRequest).toHaveCount(0);
  });

  test("the phone bar offers Call, WhatsApp and the page's reservation button, but not on /book", async ({ page }) => {
    await page.goto("/dining");
    const bar = page.getByRole("navigation", { name: "Contact us" });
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
    await expect(page.getByRole("navigation", { name: "Contact us" })).toHaveCount(0);
  });
});
