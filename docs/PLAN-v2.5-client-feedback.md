# PLAN v2.5 — Client feedback round (Dec 15) and hotel contracts

Status legend: DONE · DOING · TODO. Each task lists what changes and how it is verified.

## Already done this round
- EUR/USD price currency per trip, package and accommodation; clients see USD by default. DONE
- Children policy editor (trips, Nile, packages, accommodations, rooms) with price per age range. DONE
- Private tiers: from–to party size, adult price, price per child age range. DONE
- Per-room accommodations charge children by age range (also inside packages/multi-day trips). DONE
- Partners capped at 10 rooms per booking, told to contact by e-mail/WhatsApp. DONE
- Timeline item description in English and Italian. DONE

## 1. Hotel contracts (25 PDFs from WhatsApp, 2026-12-05) — DONE (import waits for the markup)
- Source data transcribed page by page into `backend/database/data/hotel-contracts/*.json`
  (file name, page, booking window, validity, basis, rates, supplements, children, cancellation, payment, unclear items).
- New table `hotel_contracts` keeps every source file with its status (current / expired / unclear) and the
  building it was matched to, so every imported value traces back to file + page.
- Artisan `hotels:import-contracts` (dry run by default, `--apply` to write, `--markup=` percent):
  matches hotels by normalised name; unmatched hotels are created as DRAFT accommodations (never published),
  rooms from the contract room types, season prices = net × (1 + markup), children policy from the contract,
  cancellation text, release days. Existing populated fields are never overwritten (conflicts reported).
- Report `docs/hotel-contracts-report.md`: inventory, per hotel MATCHED / MISSING / CONFLICT / EXPIRED / UNCLEAR.
- Verify: feature test for the importer (dry run writes nothing, apply is idempotent, conflicts not overwritten).

## 2. Trip routes instead of meeting point — DONE
- `route_stops` JSON on trips: ordered stops `{name: {en, it}, lat, lng, kind: pickup|stop|dropoff}`.
- Admin: "Route" section replaces "Meeting point" (repeater with location picker per stop); old meeting point kept read-only
  as the first stop when no route exists.
- API: `route` array on trip detail; frontend trip page shows the route list with numbered stops and a map polyline.
- Verify: admin save test + API test; Chrome check of the trip page.

## 3. Cancellation policy from a static page or custom text — DONE
- `cancellation_policy_source` on trips/packages/buildings: `custom` (current text) or `page` (the Cancellation policy page).
- Admin: a switch "Use the Cancellation policy page"; API returns the page content and link when chosen.
- Verify: API test for both sources.

## 4. Trip card features as an admin list with icons — DONE
- `trip_features` table (code, name en/it, icon, sort, active), seeded from the current enum values (same codes, so
  existing trips keep their features). Admin CRUD page like Amenities with an icon picker (lucide icons the site draws).
- Trip form options and card API (`code, label, icon`) read the table. Enum stays only as seed source.
- Verify: admin CRUD test, card API test.

## 5. Nile facilities from Amenities — DONE
- Nile "Facilities" select reads `Amenity::options()`; API uses `Amenity::present()` (label + icon). Old free-text codes still
  show (headline + default icon).
- Verify: API test.

## 6. Package accommodations — where to manage — DONE
- Already managed in Package → "Stages and days": each stage links accommodation rooms (PackageStageRoom).
  Add a clear "Accommodation" heading + help text + link to the accommodation, and an empty state that explains it.

## 7. Reviews: booking reviews + admin reviews on every service; home stays Google — DONE
- `reviews` table (morph reviewable: trip/package/building/transfer route; booking_id nullable; author name, country, rating 1–5,
  title, body, locale, source client|admin, status pending|approved|rejected, travelled_on).
- Clients review a completed booking (one per booking, from the account/booking page); admins add/edit/approve reviews.
- API: product detail returns approved reviews + average; home keeps Google reviews.
- Verify: API + admin tests.

## 8. Google and Facebook login settings in the admin — DONE
- Google client ID already in Settings; add Facebook app ID (+ secret for token check) to Settings → Sign-in,
  token verification for Facebook in `SocialTokenVerifier`, `/meta` exposes the public IDs, frontend shows the buttons only when set.
- Verify: auth test with a faked Graph API response.

## 9. Destination catalog PDF on the home page — DONE
- Destinations get an optional catalog PDF (admin upload). Home destination cards: desktop hover / mobile tap reveals
  "View" (existing) and "Catalog"; catalog opens a page `/destinations/{slug}/catalog` that shows the PDF inline, with download.
- Verify: admin upload test, API field, Chrome check.

## 10. Child date of birth instead of age — DONE
- Booking forms ask each child's date of birth; age is computed on the travel / check-in date and sent as today
  (`child_ages`), and birth dates are stored on the booking travellers.

## 11. Partner release period and balance due date — DONE
- Release period (days before arrival) per accommodation/trip for partners: partner bookings inside the release window
  are refused with "contact us". Deposit bookings get `balance_due_on` = arrival − balance days (setting), shown on the
  booking, voucher and partner panel.

## 12. MCP write tools — DONE
- Extend the existing Laravel MCP server: schema discovery (accommodation and trip types/fields from the real enums and
  validation rules), validate-only and create/update tools for accommodations (with rooms, prices, policies) and every
  trip type, through the existing services and form-request rules; audit via activity log; `dry_run` on every write.
- Verify: MCP tool tests + a real MCP client listing tools.

## 13. Free map, road routes and map switch — DONE
- Admin Settings → Website maps: free OpenStreetMap map (default) or Google Maps, for every map on the site.
- Free map (MapLibre + OpenFreeMap vector tiles, place names in English): pins, price tags, numbered route stops joined by the road path from `GET /api/v1/route` (OSRM, cached).
- Final report: `docs/REPORT-v2.5.md`.
