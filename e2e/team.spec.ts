import { expect, test } from "@playwright/test";

async function checkTeam(page: import("@playwright/test").Page) {
  // The founder, just above the team: portrait, title, the businesses he founded in order, motto. Not a team card.
  const founder = page.getByRole("region", { name: "Mr. Dilip Gupta" });
  await expect(founder.getByRole("img", { name: "Mr. Dilip Gupta, founder of Hotel Ganga Imperial" })).toBeVisible();
  await expect(founder.getByText("Founder and Business Leader")).toBeVisible();
  await expect(founder.getByRole("list", { name: "Businesses he founded" }).getByRole("listitem")).toHaveText([
    /^Ganga Trading Company\s*Est\. 1998$/,
    /^Ganga Steels$/,
    /^Hotel Ganga Imperial\s*Est\. 2026$/,
  ]);
  await expect(founder.getByText("A Legacy of Trust. A Vision for Tomorrow.")).toBeVisible();
  const top = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  const team = page.getByRole("region", { name: "Meet our team" });
  expect(await founder.evaluate(top)).toBeLessThan(await team.evaluate(top));

  await expect(team.getByRole("heading", { name: "Meet our team", level: 2 })).toBeVisible();
  // Managing Director, General Manager, front desk. The travel partner's founder is no longer listed.
  await expect(team.getByRole("heading", { level: 3 })).toHaveText([
    "Shubham Gupta",
    "Dinesh Singh Rathore",
    "Our front desk team",
  ]);
  await expect(page.getByText("Ashfaque")).toHaveCount(0);

  // Every portrait is the same size.
  const sizes = await team.getByRole("img").evaluateAll(imgs => imgs.map(i => i.getBoundingClientRect().width));
  expect(new Set(sizes).size).toBe(1);

  // Managing Director: photo, Call only; his first paragraph shows, the other three open under "More about Shubham".
  const md = team.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Shubham Gupta" }) });
  await expect(md.getByRole("img", { name: "Shubham Gupta, Managing Director" })).toBeVisible();
  await expect(md.getByText(/^Shubham Gupta, Managing Director of Hotel Ganga Imperial/)).toBeVisible();
  const philosophy = md.locator("p", { hasText: /^His philosophy: “Excellence in every detail/ });
  await expect(philosophy).toBeHidden();
  await md.getByText("More about Shubham").click();
  await expect(philosophy).toBeVisible();
  await expect(
    md.locator("p").filter({ hasText: /^(Shubham Gupta, Managing|His vision|Driven by|His philosophy)/ }),
  ).toHaveCount(4);
  await md.getByText("Less about Shubham").click();
  await expect(philosophy).toBeHidden();
  await expect(md.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+919621850291");
  await expect(md.getByRole("link", { name: /WhatsApp/ })).toHaveCount(0);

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
  const gm = team.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Dinesh Singh Rathore" }) });
  await expect(gm.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+917268895995");
  await expect(gm.getByRole("link", { name: /WhatsApp/ })).toHaveCount(0);
}

test("the home page shows Meet our team with Call and WhatsApp buttons", async ({ page }) => {
  await page.goto("/");
  await checkTeam(page);
});

test("the Contact page shows the same team section, above the contact details", async ({ page }) => {
  await page.goto("/contact");
  await checkTeam(page);
  // The people first (founder, then team), then the numbers and directions.
  const top = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  const team = await page.getByRole("region", { name: "Meet our team" }).evaluate(top);
  expect(team).toBeLessThan(await page.locator("#contact-details").evaluate(top));
});
