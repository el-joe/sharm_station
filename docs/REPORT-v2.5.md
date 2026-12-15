# Report v2.5: client feedback round, hotel contracts and MCP server

Date: 2026-12-15. Nothing is committed yet; every change below is in the working tree.

## 1. Project discovery

- **Stack:** Laravel 12 back end, with the admin panel (Blade) and the JSON API `/api/v1`. The website is Next.js 16 (App Router, cache components, next-intl en/it). MySQL. The MCP server uses `laravel/mcp` over HTTP at `/mcp`.
- **Accommodation:** `Building` (type: hotel, apartment, villa, hostel) owns `Room` records. Prices live in `ProductPrice` (base per nationality group) and `SeasonPrice` (dated seasons). The children policy is `ChildPolicy` + `ChildAgeBand`, set on the building or overridden per room.
- **Trip types** come from the `TripType` enum: `single_day`, `multi_day`, `nile`. Packages are a separate model.
- **Workflows reused:** the admin form requests (validation, permissions), the services (`TripService`, `BuildingService`, `RoomService`, `PriceMatrixService`, `ChildPolicyService`) and the activity log (`LogsActivity`).

## 2. PDF analysis (hotel contracts)

- WhatsApp chat +20 10 10362636, 2026-12-05: **26 PDFs**.
  - 25 hotel rate sheets.
  - 1 brochure: Sharm Station's own catalogue, used for the destination catalogue feature.
- **Status:** 24 current, 1 expired, 0 unreadable. Each file is transcribed page by page into `backend/database/data/hotel-contracts/*.json`, keeping file name and page for every value.
- **Database comparison:** none of the contract hotels existed (the database had 2 demo hotels), so every hotel is **MISSING**. Per-file detail is in `docs/hotel-contracts-report.md`.
- **Rates are supplier NET (non-commissionable).** They are **not imported yet**: the importer needs your selling markup.
  - Dry run: `php artisan hotels:import-contracts`
  - Apply: `php artisan hotels:import-contracts --apply --markup=<percent>`
  - Apply creates the hotels as DRAFT with rooms, season prices, children policy (by child position), cancellation text and release days. It never overwrites a filled field; conflicts are reported instead.

## 3. Database changes

New migrations, all additive with no data removed:
- `price_currency` on products (EUR/USD).
- Child prices on private tiers.
- `child_position` on child age bands.
- `hotel_contracts` table (source tracking).
- `route_stops` on trips.
- `cancellation_from_page`.
- `trip_card_features` table, seeded with the old codes.
- `reviews` table.
- `catalog_pdf` on destinations.

New setting: `site.map_provider` (default `osm`).

## 4. Client feedback: what changed

| Request | Result |
|---|---|
| Route instead of meeting point | Admin route editor (pick-up, stops, drop-off with coordinates). The trip page shows the route on a map: numbered pins joined by the real road path, with distance and time, plus a numbered list of stops. |
| Free map / Google Maps switch | Admin → Settings → Website maps. **Free map (OpenStreetMap data, OpenFreeMap tiles, place names in English) is the default** and applies to every map on the site. Road paths come from OSRM through `GET /api/v1/route`, cached for good. Set `ROUTING_URL` to use a self-hosted OSRM. |
| Cancellation policy from page or own text | Switch per trip, package and accommodation. With the page option, the card shows a short excerpt and links to the full page. |
| Card features with icons | Admin → Catalogue → Card features (list, icon picker, en/it, show/hide). |
| Timeline description in en/it | Done. |
| Child prices per age range (all trip types, rooms, private tiers) | Children policy editor with age ranges, discount type and child #1/#2/#3. Prices are recalculated in all four pricing engines. The booking widget lists the adult and child prices separately. |
| Several Nile cabins per booking, priced per age | Done earlier this round. |
| Nile facilities from Amenities | Done. |
| Package accommodations | Package → "Stages, days and hotels" tab, with help text. |
| Reviews merged | Guest reviews from completed bookings and staff reviews on every product (Admin → Content → Guest reviews). The product page shows them with the same rating in the header. The home page keeps Google reviews. Products with no reviews yet show Google reviews. |
| Google + Facebook login from the admin | Settings → Social sign-in. The Facebook secret is stored encrypted. Each button appears only when its ID is set. |
| Destination catalogue PDF | Upload per destination. Home cards show View / Catalogue on hover (tap on mobile). The catalogue opens as a page inside the site, with Open and Download buttons. |
| Partner limit of 10 rooms | Done (contact by e-mail or WhatsApp). |
| Child date of birth instead of age | All booking forms. Age is computed on the travel or check-in date. |
| Release period and balance due date | Release days per product for partners; the balance due date is set on deposit bookings. |
| EUR/USD | Product price currency is EUR or USD. Clients see USD by default and can book in USD. |

## 5. MCP server

- **Endpoint:** `https://<api-host>/mcp` (HTTP). Authentication is a staff token with the `mcp` ability, created in Admin → Settings → MCP access. That page also shows the `claude mcp add` command and the Claude Desktop JSON.
- **Read tools:** `list_trips`, `get_trip`, `list_packages`, `get_package`, `list_transfers`, `list_accommodations`, `get_accommodation` (search, filters and pagination on the list tools).
- **Discovery:** `describe_catalogue_schema` reads the real admin form rules and enum values for trips, accommodations, rooms and children policies, plus the ids of destinations, amenities, card features and nationality groups. New trip types or fields appear without any MCP change.
- **Write tools:** `save_trip` (every trip type), `save_accommodation` (building + rooms in one transaction), `set_price_matrix` (read or replace base and season prices of a trip, package, room, transfer route or room option), `set_children_policy`.
  - Each runs the admin panel's own validation and permissions; editors cannot change prices.
  - Each write is logged in the activity log under the token's user.
  - New trips and accommodations are saved as drafts.
  - `dry_run` defaults to true: the whole save runs, including the season-overlap checks, and is rolled back.
- **Suggestions (not live):** `create_accommodation_suggestion`, `suggest_seo`.
- **Example:** `describe_catalogue_schema` → `save_trip {"data": {"type": "nile", …}}` (dry run) → `save_trip {…, "dry_run": false}` → `set_price_matrix {"product_type": "trip", "id": 12}` to read the price fields → `set_price_matrix {…, "seasons": [...], "dry_run": false}`.

## 6. Testing

- **Back end:** 629 tests pass. New tests cover MCP writes (each tool, dry run, rollback, validation, permissions), routes, reviews, children policy, card features, the contract importer, website revalidation and the map provider setting.
- **Front end:** `tsc` and `eslint` are clean.
- **Chrome check (localhost:3000 + admin):**
  - Trip routes on the free map (2 stops and 4 stops: Cairo hotel → Pyramid → Sphinx → Egyptian Museum, with English place names, in en and it) and on Google Maps, and switching between them.
  - Guest review added in the admin and shown on the trip page.
  - Catalogue upload, home card buttons and the viewer page.
  - Card features admin.
  - Cancellation page switch.
  - Child date of birth with the age-range price.
  - Accommodation map with price pins.
- **MCP:** tools are listed over the HTTP endpoint with a real token (feature test). Not yet tried from Claude Desktop.

## 7. Known limits

- **Hotel import:** waiting for the markup decision (section 2).
- **Free map traffic:** tiles come from OpenFreeMap and routes from the public OSRM server, which suit the current traffic; move to a hosted or self-hosted plan if traffic grows.
- **Local dev:** through Apache, sharm-station.loc does not load the website's scripts in dev mode (the dev server's live-reload connection is not proxied). Use http://localhost:3000, or a production build behind Apache.
- **Facebook button:** not checked in the browser; it needs a real Facebook App ID. Covered by back-end tests.
- **Test data left in the dev database:**
  - Route stops on "Desert buggy safari" (cancellation set to the page option).
  - Review by "QA Tester".
  - A 3-page test catalogue on Sharm El Sheikh.
