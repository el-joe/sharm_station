import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { adminBookingId, adminFlash, asAdmin, createTripBooking } from "./flows";
import { ADMIN_URL } from "./helpers";
import { apiContext, authFile, isoDate, money, setNationality } from "./helpers";

/**
 * v2.4 phase 2 (F1–F3): unavailable rooms in the property listing, rooms grouped by property, the availability table
 * and the multi-room booking with the
 * RoomAllocationBoard (combinations, tap allocation, validation, extra beds), hotel rooms on trips (customer
 * and partner panel).
 */

const BUILDING = { slug: "hotel-nile-view", name: "Hotel Nile View" };
const MULTI_DAY = "luxor-valley-of-the-kings-3-days";

/** A stay far enough ahead and different on every run (bookings hold their rooms' nights). */
function stay(nights: number) {
  const start = 150 + Math.floor(Math.random() * 400);
  return { check_in: isoDate(start), check_out: isoDate(start + nights) };
}

async function totalOf(scope: Locator) {
  return money((await scope.getByText(/^Total\s*€/).first().textContent()) ?? "");
}

async function fillCheckout(page: Page) {
  const lead = page.getByRole("group", { name: "Lead traveller" });
  await lead.getByRole("textbox", { name: "First name" }).fill("E2E");
  await lead.getByRole("textbox", { name: "Last name" }).fill("Rooms");
  await lead.getByRole("textbox", { name: "Email" }).fill("e2e.rooms@example.test");
  await lead.getByRole("textbox", { name: "Mobile phone" }).fill("+39 333 123 4567");
  await lead.getByRole("combobox", { name: "Country of residence" }).click();
  await page.getByRole("option", { name: "Italy" }).click();
  const others = page.getByRole("group", { name: "Other travellers" });
  if (await others.isVisible().catch(() => false)) {
    const items = others.getByRole("listitem");
    for (let i = 0; i < (await items.count()); i++) {
      await items.nth(i).getByRole("textbox", { name: "First name" }).fill(`E2E${i + 2}`);
      await items.nth(i).getByRole("textbox", { name: "Last name" }).fill("Rooms");
    }
  }
  await page.getByRole("textbox", { name: "Special requests" }).fill("E2E automated test booking, please ignore.");
  await page.getByRole("checkbox", { name: /I accept the terms/ }).check();
}

async function submitCheckout(page: Page) {
  const created = page.waitForResponse((r) => /\/api\/(v1|proxy)\/bookings(\?|$)/.test(r.url()) && r.request().method() === "POST");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  const res = await created;
  expect(res.status(), await res.text()).toBe(201);
  return { body: res.request().postDataJSON() as Record<string, unknown>, booking: (await res.json()).data as Record<string, unknown> };
}

test.beforeEach(async ({ context }) => {
  await setNationality(context, "IT");
});

/** Expands every property's price list ("See all N rooms") so all its rooms are on screen. */
async function expandPriceLists(page: Page) {
  for (const more of await page.getByRole("button", { name: /^See all \d+ rooms$/ }).filter({ visible: true }).all()) await more.click();
}

test("the listing selects a property only; unavailable rooms are greyed there and not selectable in the property", async ({ page }) => {
  // One night: the Coral Bay rooms need two (min_stay); four guests do not fit the single room (capacity).
  const { check_in, check_out } = stay(1);
  await page.goto(`/en/accommodation?check_in=${check_in}&check_out=${check_out}&adults=4`);
  await expect(page.getByTestId("property-card").filter({ visible: true }).first()).toBeVisible();
  await expandPriceLists(page);
  const rows = page.locator('[data-testid="property-room"]').filter({ visible: true });
  const unavailable = page.locator('[data-testid="property-room"][data-available="false"]').filter({ visible: true });
  await expect(unavailable.first()).toBeVisible();
  await expect(unavailable.filter({ hasText: "Stay too short or too long" }).first()).toBeVisible();
  await expect(unavailable.filter({ hasText: "Too small for your party" }).first()).toBeVisible();
  // The price lists are read-only: no room can be selected or opened from the listing.
  await expect(rows.getByRole("link")).toHaveCount(0);
  await expect(rows.getByRole("button")).toHaveCount(0);
  for (const row of await unavailable.all()) await expect(row).toContainText("Unavailable");
  await expect(page.locator('[data-testid="property-room"][data-available="true"]').filter({ visible: true }).first()).toContainText("Available");
  for (const card of await page.getByTestId("property-card").filter({ visible: true }).all()) {
    const states = await card.locator('[data-testid="property-room"]').filter({ visible: true }).evaluateAll((els) => els.map((e) => e.getAttribute("data-available")));
    expect(states).toEqual([...states].sort((a, b) => (a === b ? 0 : a === "true" ? -1 : 1)));
  }

  // Rooms are chosen inside the property: its room list keeps the stay and offers no Select button for the
  // room that cannot be booked.
  const room = unavailable.filter({ hasText: "Stay too short or too long" }).first();
  const roomName = (await room.locator("th span, p").first().innerText()).trim();
  const owner = page.getByTestId("property-card").filter({ visible: true }).filter({ has: page.getByText(roomName, { exact: true }) }).first();
  await owner.getByTestId("choose-rooms").filter({ visible: true }).first().click();
  await expect(page).toHaveURL(new RegExp(`/en/buildings/[^?]+\\?.*check_in=${check_in}.*#availability$`));
  const availability = page.getByRole("region", { name: "Available rooms", exact: true });
  const row = availability.getByTestId("availability-row").filter({ visible: true }).filter({ hasText: roomName }).first();
  await expect(row).toHaveAttribute("data-available", "false");
  await expect(row.getByTestId("select-room")).toHaveCount(0);
});

test("properties list their rooms grouped, link to the property availability and show on the map", async ({ page }) => {
  const { check_in, check_out } = stay(2);
  await page.goto(`/en/accommodation?check_in=${check_in}&check_out=${check_out}&adults=2`);
  await expect(page.getByRole("switch", { name: "Group by building" })).toHaveCount(0);
  // Streaming can leave a hidden copy of the results in a <div hidden id="S:n">: assert on the visible one.
  await expect(page.getByTestId("results-summary").filter({ visible: true })).toContainText(/\d+ propert(y|ies) found · .+ · 2 nights/);
  const card = page.getByTestId("property-card").filter({ visible: true }).filter({ has: page.getByRole("heading", { name: new RegExp(BUILDING.name) }) });
  await expect(card).toHaveCount(1);
  await expect(card.getByTestId("recommended-room")).toContainText("Recommended for 2 adults");
  await expect(card).toContainText("2 nights, 2 adults");

  // "Room types & prices" is open by default and collapses.
  const toggle = card.getByRole("button", { name: "Room types & prices" });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(card.locator('[data-testid="property-room"]').filter({ visible: true }).first()).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(card.locator('[data-testid="property-room"]').filter({ visible: true })).toHaveCount(0);
  await toggle.click();

  // "See availability" opens the property's availability with the stay.
  const cta = card.getByRole("link", { name: "See availability" });
  await expect(cta).toHaveAttribute("href", new RegExp(`/en/buildings/${BUILDING.slug}\\?.*check_in=${check_in}.*#availability$`));

  // "Show on map" switches to the map view.
  await card.getByRole("button", { name: "Show on map" }).click();
  await expect(page).toHaveURL(/view=map/);
  await expect(page.getByTestId("property-row").filter({ hasText: BUILDING.name })).toBeVisible();
});

test("room list: selected rooms are handed to the multi-room booking, one room per guest at most", async ({ page }) => {
  const { check_in, check_out } = await freeStay(["Twin room", "Triple room"]);
  await page.goto(`/en/buildings/${BUILDING.slug}?check_in=${check_in}&check_out=${check_out}&adults=2`);
  const availability = page.getByRole("region", { name: "Available rooms", exact: true });
  await expect(availability.getByTestId("stay-summary")).toContainText("2 nights");
  const reserve = page.getByTestId("availability-reserve");
  await expect(reserve).toHaveCount(0);
  for (const name of ["Twin room", "Triple room"]) {
    await availability.getByRole("button", { name: `Select room: ${name}` }).click();
  }
  // 2 guests: no third room.
  await expect(availability.getByTestId("rooms-cap")).toBeVisible();
  await expect(availability.getByTestId("select-room").first()).toBeDisabled();
  await expect(page.getByTestId("availability-bar")).toContainText("2 rooms for 2 nights");
  await reserve.click();
  await expect(page.getByTestId("availability-bar")).toHaveCount(0);
  const section = page.getByRole("region", { name: "Book several rooms" }).first();
  await expect(section.getByTestId("allocation-board").locator("li[data-room]")).toHaveCount(2);
  await expect(section.getByTestId("allocation-board").getByTestId("allocation-status")).toContainText("All 2 guests are in a room");
});

test("multi-room booking: combinations, tap allocation, validation, extra bed and a 2-room booking", async ({ page }) => {
  const { check_in, check_out } = stay(2);
  await page.goto(`/en/buildings/${BUILDING.slug}?check_in=${check_in}&check_out=${check_out}&adults=3&children=1`);
  const section = page.getByRole("region", { name: "Book several rooms" }).first();
  await section.scrollIntoViewIfNeeded();
  await section.getByRole("combobox", { name: "Age of child 1" }).click();
  await page.getByRole("option", { name: "9 years", exact: true }).click();

  // Best combinations: apply the first one with two rooms.
  const combo = section.getByTestId("combination").filter({ hasText: "2 rooms" }).first();
  await expect(combo).toBeVisible();
  const comboTotal = money((await combo.locator(".text-xl").textContent()) ?? "");
  await combo.getByRole("button", { name: /^Choose combination/ }).click();
  const board = section.getByTestId("allocation-board");
  await expect(board.getByTestId("allocation-status")).toContainText("All 4 guests are in a room and every room is valid");
  const aside = section.getByRole("complementary");
  await expect(aside.getByTestId("quote-room")).toHaveCount(2);
  await expect.poll(() => totalOf(aside)).toBeCloseTo(comboTotal, 2);

  // Tap to select, then "Remove from the room": the server-mirrored rule is shown at once.
  await board.getByRole("button", { name: /^Adult 1, in Room 1/ }).click();
  await expect(board.getByRole("button", { name: /^Adult 1 selected/ })).toHaveAttribute("aria-pressed", "true");
  await board.getByRole("button", { name: "Remove Adult 1 from the room" }).click();
  await expect(board.getByTestId("allocation-status")).toContainText("Every guest must be in a room.");
  await expect(section.getByTestId("multi-room-reserve")).toBeDisabled();
  await expect(page.getByRole("status").filter({ hasText: "Adult 1 is not in a room." })).toBeAttached();

  // Tap again and place the adult in Room 1.
  await board.getByRole("button", { name: /^Adult 1, not in a room/ }).click();
  await board.getByRole("button", { name: "Move Adult 1 to Room 1" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Adult 1 moved to Room 1." })).toBeAttached();
  await expect(board.getByTestId("allocation-status")).toContainText("every room is valid");

  // Extra bed: +price per night × nights.
  await expect.poll(() => totalOf(aside)).toBeCloseTo(comboTotal, 2);
  const before = await totalOf(aside);
  const room1 = board.locator("li[data-room]").first();
  await room1.getByRole("button", { name: "Add one: Extra beds · Room 1" }).click();
  await expect.poll(() => totalOf(aside)).toBeGreaterThan(before);
  await expect(aside.getByText(/^Extra bed · 2 × €/)).toBeVisible();
  const withBed = await totalOf(aside);
  expect(withBed - before).toBeCloseTo(50, 2);

  await expect(section.getByTestId("multi-room-reserve")).toBeEnabled();
  await section.getByTestId("multi-room-reserve").click();
  await expect(page).toHaveURL(/\/en\/checkout/);
  await expect(page.getByRole("region", { name: "Rooms" })).toBeVisible();
  await fillCheckout(page);
  const { body, booking } = await submitCheckout(page);
  const rooms = body.rooms as { room_id: number; adults: number; children_ages: number[]; extra_beds: number }[];
  expect(rooms).toHaveLength(2);
  expect(rooms[0].extra_beds).toBe(1);
  expect(rooms.reduce((s, r) => s + r.adults, 0)).toBe(3);
  expect(rooms.flatMap((r) => r.children_ages)).toEqual([9]);
  expect(booking.rooms as unknown[]).toHaveLength(2);
  expect(Number((booking.totals as { total: number }).total)).toBeCloseTo(withBed, 2);

  await expect(page).toHaveURL(new RegExp(`/en/booking/${booking.reference}`));
  await expect(page.getByTestId("booking-rooms").filter({ visible: true }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByTestId("quote-room").filter({ visible: true })).toHaveCount(2);
});

/**
 * HTML5 drag and drop with real mouse moves (Locator.dragTo's single step is not reliable for drag events), retried
 * until `done` holds: the board's height changes while quotes load, which can move the drop target mid-drag.
 */
async function drag(page: Page, source: Locator, target: Locator, done: Locator) {
  await expect(async () => {
    // Centre the target: the sticky header and section bar can cover an edge-aligned drop point.
    await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const a = (await source.boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 3 });
    const b = (await target.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + 30, { steps: 10 });
    await page.mouse.up();
    await expect(done).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });
}

/** A 2-night stay on which the given rooms of the building are free (GET /rooms reports availability). */
async function freeStay(roomNames: string[]) {
  const api = await apiContext();
  try {
    for (let i = 0; i < 15; i++) {
      const s = stay(2);
      const res = await api.get("rooms", { params: { building: BUILDING.slug, check_in: s.check_in, check_out: s.check_out, per_page: 48 } });
      const rooms = (await res.json()).data as { name: string; available: boolean }[];
      if (roomNames.every((n) => rooms.find((r) => r.name === n)?.available)) return s;
    }
    throw new Error(`no free stay for ${roomNames.join(", ")}`);
  } finally {
    await api.dispose();
  }
}

test("allocation board: rooms added by hand, drag and drop, empty-room rule", async ({ page }) => {
  const { check_in, check_out } = await freeStay(["Twin room", "Triple room"]);
  // Mouse drags do not auto-scroll: keep the pool and both rooms on screen.
  await page.setViewportSize({ width: 1440, height: 2200 });
  await page.goto(`/en/buildings/${BUILDING.slug}?check_in=${check_in}&check_out=${check_out}&adults=2`);
  const section = page.getByRole("region", { name: "Book several rooms" }).first();
  await section.getByRole("combobox", { name: "Add a room" }).click();
  await page.getByRole("option", { name: /^Twin room/ }).click();
  await section.getByRole("combobox", { name: "Add a room" }).click();
  await page.getByRole("option", { name: /^Triple room/ }).click();
  const board = section.getByTestId("allocation-board");
  const rooms = board.locator("li[data-room]");
  await expect(rooms).toHaveCount(2);
  await expect(board.getByTestId("allocation-status")).toContainText("Every guest must be in a room.");

  await drag(page, board.getByRole("button", { name: /^Adult 1,/ }), rooms.nth(0), rooms.nth(0).getByRole("button", { name: /^Adult 1, in Room 1/ }));
  await drag(page, board.getByRole("button", { name: /^Adult 2,/ }), rooms.nth(1), rooms.nth(1).getByRole("button", { name: /^Adult 2, in Room 2/ }));
  await expect(board.getByTestId("allocation-status")).toContainText("All 2 guests are in a room and every room is valid");

  // Both adults in Room 1: Room 2 is empty (SRS 7.2), booking blocked.
  await drag(page, board.getByRole("button", { name: /^Adult 2,/ }), rooms.nth(0), rooms.nth(0).getByRole("button", { name: /^Adult 2, in Room 1/ }));
  await expect(rooms.nth(1).getByTestId("room-errors")).toContainText("Room 2 is empty: every booked room needs at least one guest.");
  await expect(section.getByTestId("multi-room-reserve")).toBeDisabled();

  // Removing the empty room makes the stay valid again.
  await rooms.nth(1).getByRole("button", { name: /^Remove Room 2/ }).click();
  await expect(board.getByTestId("allocation-status")).toContainText("every room is valid");
  await expect(section.getByTestId("multi-room-reserve")).toBeEnabled();
});

/** Hotels section of a trip / package page: picks BUILDING in the dropdown of a stage (0 = trip) and its first free double in the modal. */
async function addHotelRoom(page: Page, stage: number) {
  const section = page.getByTestId(`stage-hotels-${stage}`);
  await section.getByRole("combobox").click();
  await section.getByRole("option", { name: BUILDING.name }).click();
  const modal = page.getByRole("dialog", { name: BUILDING.name });
  await modal.getByRole("button", { name: "Add room: Standard double room" }).click();
  await expect(modal.getByText("Everyone has a bed")).toBeVisible();
  await modal.getByRole("button", { name: "Done" }).click();
  await expect(section.getByTestId("chosen-room")).toHaveCount(1);
}

type HotelRoom = { room_id: number; stage_position: number; adults: number };

test("trip: the hotels of the destination are listed with their rooms, quoted and booked", async ({ page }) => {
  await page.goto(`/en/trips/${MULTI_DAY}`);
  const widget = page.getByRole("complementary", { name: "Booking" });
  await expect.poll(() => totalOf(widget)).toBeGreaterThan(0);
  const before = await totalOf(widget);
  await addHotelRoom(page, 0);
  await expect(widget.getByTestId("stage-hotels-summary").filter({ visible: true })).toContainText(BUILDING.name);
  await expect.poll(() => totalOf(widget)).toBeGreaterThan(before);

  await widget.getByRole("button", { name: "Reserve now" }).click();
  await expect(page).toHaveURL(/\/en\/checkout/);
  await fillCheckout(page);
  const { body, booking } = await submitCheckout(page);
  const rooms = body.room_options as HotelRoom[];
  expect(rooms).toHaveLength(1);
  expect(rooms[0]).toMatchObject({ stage_position: 0, adults: 2 });
  expect((booking.rooms as { room_id: number | null }[]).some((r) => r.room_id === rooms[0].room_id)).toBe(true);
});

test("package: a hotel chosen for a stage shows in the booking card, is quoted, removed and booked", async ({ page }) => {
  await page.goto("/en/packages/classic-egypt-8-days");
  const widget = page.getByRole("complementary", { name: "Booking" });
  const summary = widget.getByTestId("stage-hotels-summary").filter({ visible: true });
  await expect.poll(() => totalOf(widget)).toBeGreaterThan(0);
  const before = await totalOf(widget);
  // Stage 2 is Luxor.
  await addHotelRoom(page, 2);
  await expect(summary).toContainText(BUILDING.name);
  await expect.poll(() => totalOf(widget)).toBeGreaterThan(before);
  await summary.getByRole("button", { name: `Remove: ${BUILDING.name}` }).click();
  await expect.poll(() => totalOf(widget)).toBe(before);

  await addHotelRoom(page, 2);
  await expect.poll(() => totalOf(widget)).toBeGreaterThan(before);
  await widget.getByRole("button", { name: "Reserve now" }).click();
  await expect(page).toHaveURL(/\/en\/checkout/);
  await fillCheckout(page);
  const { body } = await submitCheckout(page);
  expect((body.room_options as HotelRoom[]).map((r) => [r.stage_position, r.adults])).toEqual([[2, 2]]);
});

test.describe("partner panel", () => {
  test.use({ storageState: authFile("partner") });

  test("configure step with a hotel room of the destination", async ({ page }) => {
    const api = await apiContext();
    const trip = (await (await api.get(`trips/${MULTI_DAY}`)).json()).data as { title: string };
    await api.dispose();

    await page.goto("/en/partner/new");
    const nationality = page.getByRole("combobox", { name: "Client nationality" });
    await nationality.click();
    await nationality.fill("Italy");
    await page.getByRole("option", { name: /Italy$/ }).first().click();
    await page.getByRole("tab", { name: "Multi-day trips" }).click();
    const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: trip.title }) });
    await card.getByRole("button", { name: `Select ${trip.title}` }).click();

    const roomsCard = page.getByRole("region", { name: "Hotel (optional)" });
    await expect(roomsCard).toBeVisible();
    const summary = page.getByRole("region", { name: "Price summary" });
    await expect(summary.getByRole("button", { name: "Continue" })).toBeEnabled();
    const quoted = page.waitForResponse((r) => /\/partner\/quotes/.test(r.url()) && r.request().method() === "POST" && Boolean(r.request().postDataJSON()?.room_options));
    await addHotelRoom(page, 0);
    const res = await quoted;
    await expect(summary.getByRole("listitem").filter({ hasText: BUILDING.name })).toBeVisible();
    expect(res.status()).toBe(200);
    const quote = (await res.json()).data as { lines: { type: string; partner_total: number; total: number }[] };
    const line = quote.lines.find((l) => l.type === "room");
    expect(line, "room line in the partner quote").toBeTruthy();
    await expect(summary.getByRole("button", { name: "Continue" })).toBeEnabled();
  });
});

test("balance: once the deposit is paid the booking page offers the online balance payment", async ({ page, browser }) => {
  const { reference, access_token } = await createTripBooking({ email: "e2e.balance@example.test", days: 200 });
  const api = await apiContext();
  const created = (await (await api.get(`bookings/${reference}`, { params: { token: access_token! } })).json()).data;
  // Record only the deposit in the admin (the form is prefilled with the whole amount due).
  await asAdmin(browser, async (admin) => {
    await admin.goto(`${ADMIN_URL}/bookings/${await adminBookingId(admin, reference)}`);
    await admin.getByRole("spinbutton", { name: "Amount (EUR)" }).fill(String(created.totals.deposit_amount));
    await admin.getByRole("textbox", { name: "Note" }).first().fill("E2E deposit");
    await admin.getByRole("button", { name: "Record payment" }).click();
    await adminFlash(admin, /recorded|saved|payment/i);
  });
  const booking = (await (await api.get(`bookings/${reference}`, { params: { token: access_token! } })).json()).data;
  const methods = (await (await api.get(`bookings/${reference}/payment-methods`, { params: { token: access_token! } })).json()).data as { type: string; amount_due?: { amount_eur: number } }[];
  await api.dispose();
  expect(booking.payment_status).toBe("deposit_paid");

  await page.goto(`/en/booking/${reference}?token=${access_token}`);
  const section = page.getByRole("region", { name: "Pay the balance" });
  await expect(section).toBeVisible();
  await expect(section).toContainText("Your deposit is paid.");
  const online = methods.filter((m) => m.type === "online");
  if (online.length) {
    // The amount is the balance computed by the server (incl. the method's surcharge).
    await expect(section.getByRole("button", { name: /^Pay .+ securely$/ })).toBeVisible();
    const shown = money((await section.getByRole("button", { name: /^Pay .+ securely$/ }).textContent()) ?? "");
    expect(shown).toBeCloseTo(online[0].amount_due?.amount_eur ?? shown, 2);
  } else {
    await expect(section).toContainText("Online payment is not available");
  }
  // The deposit step is gone.
  await expect(page.getByRole("region", { name: "Pay now" })).toHaveCount(0);
});
