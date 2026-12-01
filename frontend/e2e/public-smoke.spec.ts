import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { horizontalOverflow, setNationality, trackConsoleErrors } from "./helpers";

/**
 * Public website smoke (EN + IT). Every page: renders its H1, no first-party console errors and,
 * on the 390 px mobile project, no horizontal overflow.
 */

let errors: string[] = [];

test.beforeEach(async ({ page, context }) => {
  await setNationality(context, "IT");
  errors = trackConsoleErrors(page);
});

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) return;
  expect(errors, "console errors").toEqual([]);
  const overflow = await horizontalOverflow(page);
  expect(overflow, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(0);
});

async function open(page: Page, path: string, h1?: string | RegExp) {
  const res = await page.goto(path);
  expect(res?.status(), `HTTP status of ${path}`).toBeLessThan(400);
  const heading = page.getByRole("heading", { level: 1 });
  if (h1) await expect(heading).toHaveText(h1);
  else await expect(heading.first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/** Booking widget: the sidebar on desktop, a bottom sheet behind "Check availability" on mobile. */
async function bookingWidget(page: Page) {
  const open = page.getByRole("button", { name: "Check availability" });
  if (await open.isVisible().catch(() => false)) {
    await open.click();
    const sheet = page.getByRole("dialog", { name: "Book this trip" });
    await expect(sheet).toBeVisible();
    return sheet;
  }
  return page.getByRole("complementary", { name: "Booking" });
}

const STATIC_PAGES: [string, RegExp | undefined][] = [
  ["/en/about", undefined],
  ["/en/contact", undefined],
  ["/en/faq", undefined],
  ["/en/booking-terms", undefined],
  ["/en/privacy", undefined],
  ["/en/cancellation-policy", undefined],
  ["/en/cookie-policy", undefined],
  ["/en/destinations", undefined],
  ["/en/destinations/luxor", /Luxor/],
];

test.describe("Public website", () => {
  test("home page", async ({ page }) => {
    await open(page, "/en", "Discover Egypt, your way");
    await expect(page.getByRole("tablist", { name: "What are you looking for?" })).toBeVisible();
    await expect(page.getByRole("region", { name: /Top destinations/ })).toBeVisible();
  });

  test("Italian home page", async ({ page }) => {
    await open(page, "/it");
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
  });

  test("trips listing and destination filter (Luxor)", async ({ page }) => {
    await open(page, "/en/trips", "Trips and tours in Egypt");
    const cards = page.getByRole("main").getByRole("article");
    await expect(cards.first()).toBeVisible();

    // The filter panel is a drawer on mobile.
    const filters = page.getByRole("button", { name: /^Filters/ });
    if (await filters.isVisible().catch(() => false)) await filters.click();
    const destination = page.getByRole("combobox", { name: "Destination" }).last();
    await destination.click();
    await destination.fill("Luxor");
    await page.getByRole("option", { name: /Luxor/ }).first().click();
    const show = page.getByRole("button", { name: /^Show/ });
    if (await show.isVisible().catch(() => false)) await show.click();
    await expect(page).toHaveURL(/destination=luxor/);
    await expect(cards.first()).toContainText("Luxor");
    for (const card of await cards.all()) await expect(card).toContainText("Luxor");
  });

  test("trip detail: per-unit widget and season table", async ({ page }) => {
    await open(page, "/en/trips/desert-buggy-safari", "Desert buggy safari");
    const widget = await bookingWidget(page);
    await expect(widget.getByRole("heading", { name: "Choose your buggy" })).toBeVisible();
    await expect(widget.getByRole("group", { name: "Quantity of Single buggy" })).toBeAttached();
    await expect(widget.getByRole("group", { name: "Quantity of Double buggy" })).toBeAttached();
    const table = page.getByRole("table", { name: "Prices and seasons" });
    await expect(table).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "From" })).toBeVisible();
    expect(await table.getByRole("row").count()).toBeGreaterThan(1);
  });

  test("per-person trip detail", async ({ page }) => {
    await open(page, "/en/trips/ras-mohammed-snorkelling", /Ras Mohammed/);
    await expect((await bookingWidget(page)).getByRole("button", { name: "Reserve now" })).toBeVisible();
  });

  test("Nile listing and detail without cabin deck (CR-8)", async ({ page }) => {
    await open(page, "/en/nile", "Nile trips");
    await page.getByRole("link", { name: /M\/S Nile Sun/ }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Nile Sun");
    await page.waitForLoadState("networkidle");
    // "sun deck" is a ship facility, not a cabin deck choice; optional cabins (v2.4 room options) are named by the
    // admin ("Upper deck cabin upgrade") and are priced add-ons by type, not a deck selector.
    let text = (await page.getByRole("main").innerText()).replace(/sun deck/gi, "");
    for (const options of await page.getByTestId("room-options").all()) {
      for (const line of (await options.innerText()).split("\n").filter((l) => l.trim())) text = text.split(line).join("");
    }
    expect(text).not.toMatch(/\bdecks?\b/i);
  });

  test("packages listing and detail", async ({ page }) => {
    await open(page, "/en/packages", "Egypt, beautifully connected");
    await page.getByRole("link", { name: "Classic Egypt 8 days" }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Classic Egypt 8 days/);
    await page.waitForLoadState("networkidle");
  });

  test("accommodation property listing and room detail with Tax included (CR-2)", async ({ page }) => {
    await open(page, "/en/accommodation", "Stays with an Egyptian view");
    const card = page.getByTestId("property-card").filter({ hasText: "Standard double room" }).first();
    await expect(card.getByText(/taxes included/i).first()).toBeVisible();
    // The listing selects the property; the room is opened from the property's availability table.
    await card.getByRole("link", { name: "See availability" }).click();
    await expect(page).toHaveURL(/\/en\/buildings\/[^/?#]+.*#availability$/);
    await page.getByRole("region", { name: "Availability", exact: true }).getByRole("link", { name: "Standard double room" }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/en\/rooms\/2/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Standard double room");
    await expect(page.getByText("Tax included").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
  });

  test("property page: review score and availability table", async ({ page }) => {
    await open(page, "/en/buildings/hotel-nile-view", /Hotel Nile View/);
    const availability = page.getByRole("region", { name: "Availability", exact: true });
    await expect(availability).toBeVisible();
    // Without dates: the stay prompt and per-night prices only.
    await expect(availability.getByText("Choose your dates to see the price of your stay")).toBeVisible();
    await expect(availability.getByTestId("availability-row").filter({ visible: true }).first()).toBeVisible();
    // Desktop: the Reserve column (disabled until a room is picked); mobile: the bottom bar appears only after picking.
    const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
    await expect(availability.getByRole("button", { name: "I'll reserve" }).filter({ visible: true })).toHaveCount(desktop ? 1 : 0);
  });

  // Lists select a property only: rooms are chosen in the property's Availability table.
  for (const [path, h1] of [["/en", "Discover Egypt, your way"], ["/en/destinations/luxor", /Luxor/]] as const) {
    test(`stay row on ${path}: property tiles linking to /buildings, no room links`, async ({ page }) => {
      await open(page, path, h1);
      // Streaming can leave a hidden copy of the section: assert on the visible one.
      const section = page.locator('section[aria-labelledby="stay-title"]').filter({ visible: true }).first();
      await section.scrollIntoViewIfNeeded();
      const tiles = section.getByTestId("property-tile");
      await expect(tiles.first()).toBeVisible();
      expect(await tiles.count()).toBeLessThanOrEqual(path === "/en" ? 4 : 6);
      await expect(section.locator('a[href*="/rooms/"]')).toHaveCount(0);
      for (const tile of await tiles.all()) {
        for (const href of await tile.getByRole("link").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""))) expect(href).toMatch(/^\/en\/buildings\/[^/?#]+(#availability)?$/);
        await expect(tile.getByRole("link", { name: /^See availability at / })).toHaveAttribute("href", /#availability$/);
      }
    });
  }

  test("transfers: image before the form and a fixed-price quote (CR-3)", async ({ page }) => {
    await open(page, "/en/transfers", "Airport and city transfers");
    const img = page.getByRole("main").getByRole("img", { name: /driver welcoming/i });
    const form = page.getByRole("heading", { name: "Route", exact: true });
    await expect(img).toBeVisible();
    const imgBox = (await img.boundingBox())!;
    const formBox = (await form.boundingBox())!;
    // Image first: above the booking steps.
    expect(imgBox.y < formBox.y || imgBox.x < formBox.x).toBeTruthy();

    const from = page.getByRole("combobox", { name: /^From/ });
    await from.click();
    await from.fill("Cairo");
    await page.getByRole("option", { name: /Cairo Airport/ }).first().click();
    // The quote is calculated as soon as the route is complete (Figma "Calculating" -> priced state).
    const quote = page.waitForResponse((r) => r.url().includes("/transfers/quote") && r.request().method() === "POST" && r.request().postData()?.includes("Giza") === true);
    const to = page.getByRole("combobox", { name: /^To/ });
    await to.click();
    await to.fill("Giza");
    await page.getByRole("option", { name: /^Giza pyramids hotels/ }).click();
    const res = await quote;
    expect(res.status()).toBe(200);
    const panel = page.getByTestId("transfer-quote");
    await expect(panel.getByText(/total/i).first()).toBeVisible();
    await expect(panel.getByText(/€\s?\d+/).first()).toBeVisible();
    await expect(panel.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
  });

  for (const [path, h1] of STATIC_PAGES) {
    test(`static page ${path}`, async ({ page }) => {
      await open(page, path, h1);
    });
  }

  test("Italian trips listing", async ({ page }) => {
    await open(page, "/it/trips");
    await expect(page.getByRole("main").getByRole("article").first()).toBeVisible();
  });

  test("unknown page renders the 404", async ({ page }) => {
    const res = await page.goto("/en/this-page-does-not-exist-e2e");
    expect(res?.status()).toBe(404);
    // The browser logs the document's own 404 status: not an application error.
    errors.splice(0, errors.length, ...errors.filter((e) => !e.includes("status of 404")));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /home/i }).first()).toBeVisible();
  });
});
