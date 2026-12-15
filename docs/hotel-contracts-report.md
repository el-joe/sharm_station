# Hotel contracts — extraction and comparison report

Source: 26 PDFs forwarded on WhatsApp by +20 10 10362636 on 2026-12-05 (25 hotel rate sheets + Sharm El-Sheikh catalogue).
Read page by page in WhatsApp's viewer on 2026-12-15 (the files could not be saved locally) and transcribed into
`backend/database/data/hotel-contracts/*.json` with the page of every table. All rates are supplier NET, non-commissionable.

Database before import: 2 demo accommodations (Hotel Nile View, Coral Bay Resort) — no contract hotel exists, so every hotel is MISSING.

Import: `php artisan hotels:import-contracts --apply --markup=<percent>` creates the missing hotels as DRAFT with rooms,
season prices (net × markup), children policy, cancellation text and release days; nothing is published or overwritten.

| # | File | Hotel(s) | Season / travel | Booking window | Status | Rooms | Basis |
|---|---|---|---|---|---|---|---|
| 1 | Amphoras Aqua Sum-27 BW till 28.02.pdf | Amphoras Aqua (Party Hotel - Adults only 18+) | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-02-28 | CURRENT | 2 | per person per night, Superior GV Room (single room / pp in DBL), AI |
| 2 | Amphoras beach Sum-27 BW till 31.01.pdf | Amphoras Beach | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-01-31 | CURRENT | 3 | per person per night, Superior GV Room (single room / pp in DBL / pp in TPL), UAI |
| 3 | Amphoras Blu Sum-27 BW till 28.02.pdf | Amphoras Blu (Ultra All-inclusive - Adults only 18+) | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-02-28 | CURRENT | 3 | per person per night, Superior GV Room (single room / pp in DBL / pp in TPL), UAI |
| 4 | Barcelo Tiran Sharm Win 26-27 BW till 15.12.pdf | Barcelo Tiran Sharm | Winter 2026-27 (SPO) (2026-11-01 → 2027-04-30) | 2026-11-26 → 2026-12-15 | CURRENT | 9 | per person per night, Superior Room (pp in single / double / triple), AI |
| 5 | Club Aqua Park Sum-27 BW till 30.04.pdf | Charmillion Club Aqua Park | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-04-30 | CURRENT | 5 | per person per night on Standard room (SGL room / pp in DBL / pp in TRPL), AI |
| 6 | Club Aqua Park Win 26-27 BW as of 01.12.pdf | Charmillion Club Aqua Park | Winter 2026-27 (2026-12-01 → 2027-04-30) | 2026-12-01 → — | CURRENT | 5 | per person per night on Standard Room (single room / pp in double / pp in triple or quadruple), meal plan not stated |
| 7 | Club Resort Sum-27 BW till 30.04.pdf | Charmillion Club Resort | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-04-30 | CURRENT | 4 | per person per night on Superior room (SGL room / pp in DBL / pp in TRPL), AI |
| 8 | Club Resort Win 26-27 BW as of 01.12.pdf | Charmillion Club Resort | Winter 2026-27 (2026-12-01 → 2027-04-30) | 2026-12-01 → — | CURRENT | 4 | per person per night on Superior Room Garden View (single room / pp in double / pp in triple), meal plan not stated |
| 9 | Dreams Beach & Vacation Win 26-27 BW Till 15.01.pdf | Dreams Beach Resort, Dreams Vacation Resort | Winter 2026-27 (2026-12-01 → 2027-04-30) | — → 2027-01-15 | CURRENT | 13 | per person per night (in SGL / DBL / TPL room), AI |
| 10 | Gardens Aqua Park Sum-27 BW till 30.04.pdf | Charmillion Gardens Aqua Park | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-04-30 | CURRENT | 4 | per person per night on Superior Room (SGL room / pp in DBL / pp in TRPL), AI |
| 11 | Gardens Aqua Park Win 26-27 BW as of 01.12.pdf | Charmillion Gardens Aqua Park | Winter 2026-27 (2026-12-01 → 2027-04-30) | 2026-12-01 → — | CURRENT | 4 | per person per night on Superior Room (pp in single / pp in double / pp in triple or quadruple), meal plan not stated |
| 12 | Jaz Belvedere Sum-27 BW till 31.01.pdf | Jaz Belvedere | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-01-31 | CURRENT | 5 | per person per night, by room type and occupancy (SGL/DBL/TPL), AI |
| 13 | Jaz Fanara Sum-27 BW till 31.01.pdf | Jaz Fanara Resort | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-01-31 | CURRENT | 5 | per person per night, by room type and occupancy, AI |
| 14 | Jaz Mirabel Beach Sum-27 BW till 31.01.pdf | Jaz Mirabel Beach | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-01-31 | CURRENT | 9 | per person per night, by room type and occupancy, AI |
| 15 | Jaz Mirabel Park Sum-27 BW till 31.01.pdf | Jaz Mirabel Park & Club | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-01-31 | CURRENT | 3 | per person per night, by room type and occupancy, AI |
| 16 | Jaz Neo Sharks Bay Sum-27 BW till 31.01.pdf | Jaz Neo Sharks Bay | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-01-30 | CURRENT | 3 | per person per night, by room type and occupancy, AI |
| 17 | Promenade Beach SPO Sum-27 & Win 27-28.pdf | Naama Bay Promenade Beach Resort | Summer 2027 and Winter 2027/2028 (2027-05-01 → 2028-04-30) | — → — | CURRENT | 2 | per room per night by occupancy (SGL/DBL/TPL), AI |
| 18 | RedSina Sum-27 BW till 31.01.pdf | TUI Magic Life RedSina | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-01-31 | CURRENT | 7 | per person per night, by room type and occupancy, AI |
| 19 | Safir Waterfalls Winter 26-27 BW till 20.01.pdf | Safir Sharm Waterfalls Resort | Winter 2026-27 (promotion) (2026-12-01 → 2027-04-30) | 2026-12-01 → 2027-01-20 | CURRENT | 1 | per person per night (SGL = single room; P.P in DBL; P.P in TRPL), AI (Premiere Package) |
| 20 | Sea Life Sum-27 BW till 30.04.pdf | Charmillion Sea Life | Summer 2027 (2027-05-01 → 2027-10-31) | — → 2027-04-30 | CURRENT | 4 | per person per night on Standard room (SGL room / pp in DBL / pp in TRPL), AI |
| 21 | Sea Life Win 26-27 BW as of 01.12.pdf | Charmillion Sea Life | Winter 2026-27 (2026-12-01 → 2027-04-30) | 2026-12-01 → — | CURRENT | 4 | per person per night on Standard Room Garden View (single room / pp in double / pp in triple), meal plan not stated |
| 22 | Sheraton Sharm Winter 26-27 SPO.pdf | Sheraton Sharm Resort | Winter 2026-27 (SPO) (2026-11-01 → 2027-04-30) | — → — | CURRENT | 3 | per person per night in double; single supplement 50%; triple reduction EUR 3 pppn, Soft AI |
| 23 | Xperience Hotels Win 26-27 BW till 10.01.pdf | Xperience Sea Breeze Resort, Xperience Kiroseiz Parkland, Xperience Kiroseiz Premier, Xperience St. George Resort | Winter 2026-27 (updated SPO) (2026-12-01 → 2027-04-30) | 2026-12-03 → 2027-01-10 | CURRENT | 17 | per person per night in double room, AI |
| 24 | Xperience Resorts Sum-27 BW till 02.12.pdf | Xperience Sea Breeze, Xperience Kiroseiz Parkland, Xperience Kiroseiz Premier, Xperience St. George | Summer 2027 (2027-05-01 → 2027-10-31) | 2026-11-23 → 2026-12-02 | EXPIRED | 17 | per person per night in double room, AI |
| 25 | Xperience Resorts Sum-27 BW till 10.01.pdf | Xperience Sea Breeze, Xperience Kiroseiz Parkland, Xperience Kiroseiz Premier, Xperience St. George | Summer 2027 (2027-05-01 → 2027-10-31) | 2026-12-03 → 2027-01-10 | CURRENT | 17 | per person per night in double room, AI |

Also received: `Sharm ElSheikh Catalogo2026.pdf` (40 pages) — Sharm Station's own brochure, used for the destination catalogue feature, not a rate sheet.

## Per file: what is imported, not supported and unclear

### Amphoras Aqua Sum-27 BW till 28.02.pdf — CURRENT
- **Amphoras Aqua (Party Hotel - Adults only 18+)**: MISSING → rooms: Superior Garden View Room, Superior Pool View
- Children policy (p.1): adult from ?; 
- Cancellation: Normal & low periods: cancellation within 48 hours of arrival = 1 night; no show = 1 night. High & peak periods: within 7 days = 1 night; within 3 days = 50% of the whole stay; no show = full stay. Early departure: one room night charged.
- Supplier payment: rooming list 2027-03-01, 50% by 2027-03-15
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements; Supplier rooming-list / payment dates (agency side)
- UNCLEAR: Which periods are 'high & peak' is not defined.

### Amphoras beach Sum-27 BW till 31.01.pdf — CURRENT
- **Amphoras Beach**: MISSING → rooms: Superior Garden View Room, Superior Pool View, Superior Sea View
- Children policy (p.1): adult from 12; 0–1.99 free; child 1 2–11.99 free; child 2 2–5.99 free; child 2 6–11.99 percent of adult 50; child 2 6–11.99 free (Family Room only — kept in the contract record, review)
- Cancellation: Normal & low periods: cancellation within 48 hours of arrival = 1 night; no show = 1 night. High & peak periods: within 7 days = 1 night; within 3 days = 50% of the whole stay; no show = full stay. Early departure: one room night charged.
- Supplier payment: rooming list 2027-02-01, 50% by 2027-02-15
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements; Supplier rooming-list / payment dates (agency side)
- UNCLEAR: Which periods are 'high & peak' is not defined.

### Amphoras Blu Sum-27 BW till 28.02.pdf — CURRENT
- **Amphoras Blu (Ultra All-inclusive - Adults only 18+)**: MISSING → rooms: Superior Garden View Room, Superior Pool View, Superior Sea View
- Children policy (p.1): adult from ?; 
- Cancellation: Normal & low periods: cancellation within 48 hours of arrival = 1 night; no show = 1 night. High & peak periods: within 7 days = 1 night; within 3 days = 50% of the whole stay; no show = full stay. Early departure: one room night charged.
- Supplier payment: rooming list 2027-03-01, 50% by 2027-03-15
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements; Supplier rooming-list / payment dates (agency side)
- UNCLEAR: Which periods are 'high & peak' is not defined.

### Barcelo Tiran Sharm Win 26-27 BW till 15.12.pdf — CURRENT
- **Barcelo Tiran Sharm**: MISSING → rooms: Superior Room, Superior Pool View, Superior Side-Sea View, Superior Beach Front, Family Room Side-Sea, Family Room Sea Front, Deluxe Swim Up, Junior Suite GV, Junior Suite SV
- Children policy: NOT_IN_DOCUMENT
- Cancellation: NOT_IN_DOCUMENT
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements; Meal plan supplements
- UNCLEAR: No children policy, cancellation or release in this SPO.
- UNCLEAR: Booking window ends today (15.12.2026).

### Club Aqua Park Sum-27 BW till 30.04.pdf — CURRENT
- **Charmillion Club Aqua Park**: MISSING → rooms: Standard Room, Family Room, Family Room Aqua Park View, Family Suite, Family Suite Pool/Aqua Park View
- Children policy (p.1): adult from 13; child 1 2–12.99 free (Promo, Standard, Family Room, Family Suite only — kept in the contract record, review); child 2 2–5.99 free (Family Room, Family Suite only — kept in the contract record, review); child 2 6–12.99 percent of adult 50 (Family Room, Family Suite only — kept in the contract record, review); child 3 0–2.99 free (Family Suite only — kept in the contract record, review); child 3 3–12.99 percent of adult 50 (Family Suite only — kept in the contract record, review)
- Cancellation: Non-guaranteed rooms: cancellation after the rooming list (cut-off) or after the deposit payment: 1 night in drop/normal periods, 3 nights in peak periods. No show on arrival day: full stay charged.
- Supplier payment: rooming list 2027-05-05, 50% by 2027-05-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: Room capacity text says Standard = 2 adults + 1 child, while the table scenario 1 shows 1 adult + 2 children.

### Club Aqua Park Win 26-27 BW as of 01.12.pdf — CURRENT
- **Charmillion Club Aqua Park**: MISSING → rooms: Standard Room, Family Room, Family Suite, Family Room Aqua Park View, Family Suite Pool/Aqua Park View
- Children policy (p.2): adult from 13; 0–1.99 free; child 1 0–12.99 free (Standard, Family Room, Family Suite only — kept in the contract record, review); child 2 0–5.99 free (Family Room, Family Suite only — kept in the contract record, review); child 2 6–12.99 percent of adult 50 (Family Room, Family Suite only — kept in the contract record, review); child 3 0–2.99 free (Family Suite only — kept in the contract record, review); child 3 3–12.99 percent of adult 50 (Family Suite only — kept in the contract record, review)
- Cancellation: NOT_IN_DOCUMENT
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements
- UNCLEAR: Source row '04.01.26 - 04.01.27' is a typo; read as 04.01.2027 only.
- UNCLEAR: Meal plan not stated in this SPO.
- UNCLEAR: No cancellation terms ('rest of contract terms remain the same').

### Club Resort Sum-27 BW till 30.04.pdf — CURRENT
- **Charmillion Club Resort**: MISSING → rooms: Superior Room, Pool View, Sea View, Beach Front
- Children policy (p.1): adult from 13; child 1 0–12.99 free; child 2 0–5.99 free; child 2 6–12.99 percent of adult 50
- Cancellation: Non-guaranteed rooms: cancellation after the rooming list (cut-off) or after the deposit payment: 1 night in drop/normal periods, 3 nights in peak periods. No show on arrival day: full stay charged.
- Supplier payment: rooming list 2027-05-05, 50% by 2027-05-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: Box 'Supplement & Reduction' lists only supplements.
- UNCLEAR: Rooming-list/deposit dates (05.05/10.05.2027) fall after the travel start 01.05.2027 — confirm.

### Club Resort Win 26-27 BW as of 01.12.pdf — CURRENT
- **Charmillion Club Resort**: MISSING → rooms: Superior Room Garden View, Superior Pool View, Superior Sea View, Superior Beach Front
- Children policy (p.2): adult from 13; 0–1.99 free; child 1 2–12.99 free; child 2 2–5.99 free; child 2 6–12.99 percent of adult 50
- Cancellation: NOT_IN_DOCUMENT
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements
- UNCLEAR: Meal plan not stated.
- UNCLEAR: No cancellation terms ('rest of contract terms remain the same').

### Dreams Beach & Vacation Win 26-27 BW Till 15.01.pdf — CURRENT
- **Dreams Beach Resort**: MISSING → rooms: Standard Garden View Room, Deluxe Elegant Direct Sea View (41 m2 + sofa bed), Deluxe Elegant Garden View (41 m2 + sofa bed), Elegant Direct Sea View (35 m2), Elegant Garden View (35 m2), Superior Direct Sea View (35 m2), Superior Direct Pool or Sea Side View (35 m2), Superior Garden View (35 m2), Family Room (70 m2, 2 units)
- **Dreams Vacation Resort**: MISSING → rooms: Standard Garden View Room, Superior Pool View (35 m2), Deluxe Pool View (40 m2), Family Room (2 units)
- Children policy (p.3): adult from 12; child 1 2–11.99 free; child 2 6–11.99 percent of adult 50
- Cancellation: No-show: full amount based on meal plan booked. Cancellation within the release period: one night in low period, full amount in high period.
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements
- UNCLEAR: Children under 2 and 2nd child under 6 not stated.
- UNCLEAR: 'Low' and 'high' period for cancellation not defined.
- UNCLEAR: Taxes inclusion not stated.

### Gardens Aqua Park Sum-27 BW till 30.04.pdf — CURRENT
- **Charmillion Gardens Aqua Park**: MISSING → rooms: Superior Room, Family Room GV, Family Room Pool, Family Suite GV/PV
- Children policy (p.1): adult from 13; child 1 2–12.99 free (Superior Room, Family Room, Family Suite only — kept in the contract record, review); child 2 2–5.99 free (Family Room, Family Suite only — kept in the contract record, review); child 2 6–12.99 percent of adult 50 (Family Room, Family Suite only — kept in the contract record, review); child 3 0–2.99 free (Family Suite only — kept in the contract record, review); child 3 3–12.99 percent of adult 50 (Family Suite only — kept in the contract record, review)
- Cancellation: Non-guaranteed rooms: cancellation after the rooming list (cut-off) or after the deposit payment: 1 night in drop/normal periods, 3 nights in peak periods. No show on arrival day: full stay charged.
- Supplier payment: rooming list 2027-05-05, 50% by 2027-05-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)

### Gardens Aqua Park Win 26-27 BW as of 01.12.pdf — CURRENT
- **Charmillion Gardens Aqua Park**: MISSING → rooms: Superior Room, Family Room Garden View, Family Room Pool View, Family Suite
- Children policy (p.2): adult from 13; 0–1.99 free; child 1 2–12.99 free (Superior Room, Family Room, Family Suite only — kept in the contract record, review); child 2 2–5.99 free (Family Room, Family Suite only — kept in the contract record, review); child 2 6–12.99 percent of adult 50 (Family Room, Family Suite only — kept in the contract record, review); child 3 0–2.99 free (Family Suite only — kept in the contract record, review); child 3 3–12.99 percent of adult 50 (Family Suite only — kept in the contract record, review)
- Cancellation: NOT_IN_DOCUMENT
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements
- UNCLEAR: Meal plan not stated.
- UNCLEAR: No cancellation terms.

### Jaz Belvedere Sum-27 BW till 31.01.pdf — CURRENT
- **Jaz Belvedere**: MISSING → rooms: Superior Room, Superior Room Sea View, Superior Family Garden View, Superior Family Pool View, Superior Family Sea View
- Children policy (p.2): adult from 13; 0–2.99 free; child 1 3–12.99 free; child 2 3–5.99 free; child 2 6–12.99 percent of adult 50
- Cancellation: Cancellations in writing to the hotel. Cancellation after the release date: one night charged on boarding basis. Cancellation within 24 hours before arrival or no show: full stay in peak period, 3 nights in other periods.
- Supplier payment: rooming list 2027-02-05, 50% by 2027-02-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: 'Peak period' not defined.

### Jaz Fanara Sum-27 BW till 31.01.pdf — CURRENT
- **Jaz Fanara Resort**: MISSING → rooms: Standard Garden View, Superior Room GV/PV, Superior Room Sea View, Deluxe Family Room Garden View, Family Suite Room Garden View
- Children policy (p.2): adult from 12; 0–2.99 free; child 1 0–11.99 free; child 2 3–11.99 percent of adult 50; child 3 3–11.99 free
- Cancellation: Cancellations in writing to the hotel. Cancellation after the release date: one night charged on boarding basis. Cancellation within 24 hours before arrival or no show: full stay in peak period, 3 nights in other periods.
- Supplier payment: rooming list 2027-02-05, 50% by 2027-02-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: 'Peak period' not defined.

### Jaz Mirabel Beach Sum-27 BW till 31.01.pdf — CURRENT
- **Jaz Mirabel Beach**: MISSING → rooms: Superior Room Garden View, Superior Room Pool View, Superior Sea View Room, Deluxe Garden View, Deluxe Pool View, Deluxe Sea Side View, Deluxe Family Room Garden View, Deluxe Family Room Pool View, Deluxe Family Room Side Sea View
- Children policy (p.2): adult from 13; 0–2.99 free; child 1 3–12.99 free; child 2 3–5.99 free; child 2 6–12.99 percent of adult 50
- Cancellation: Cancellations in writing to the hotel. Cancellation after the release date: one night charged on boarding basis. Cancellation within 24 hours before arrival or no show: full stay in peak period, 3 nights in other periods.
- Supplier payment: rooming list 2027-02-05, 50% by 2027-02-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: SGL Superior Sea View period B reads '1620 €' in the source (likely 162 €); left empty for manual review.
- UNCLEAR: 'Peak period' not defined.

### Jaz Mirabel Park Sum-27 BW till 31.01.pdf — CURRENT
- **Jaz Mirabel Park & Club**: MISSING → rooms: Superior Room Pool View, Family Pool View, Deluxe Family Room Pool View
- Children policy (p.2): adult from 13; 0–2.99 free; child 1 3–12.99 free; child 2 3–5.99 free; child 2 6–12.99 percent of adult 50
- Cancellation: Cancellations in writing to the hotel. Cancellation after the release date: one night charged on boarding basis. Cancellation within 24 hours before arrival or no show: full stay in peak period, 3 nights in other periods.
- Supplier payment: rooming list 2027-02-05, 50% by 2027-02-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: Junior Queen Suite supplement cell spans A-C; period D blank.
- UNCLEAR: 'Peak period' not defined.

### Jaz Neo Sharks Bay Sum-27 BW till 31.01.pdf — CURRENT
- **Jaz Neo Sharks Bay**: MISSING → rooms: Standard Room Pool View, Superior Pool View Room, Superior Family Room Garden View
- Children policy (p.2): adult from 12; 0–2.99 free; child 1 3–11.99 free; child 2 3–11.99 percent of adult 50
- Cancellation: Cancellations in writing to the hotel. Cancellation after the release date: one night charged on boarding basis. Cancellation within 24 hours before arrival or no show: full stay in peak period, 3 nights in other periods.
- Supplier payment: rooming list 2027-02-05, 50% by 2027-02-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: Booking window end: page says 30.01.2027, file name says 31.01.
- UNCLEAR: 'Peak period' not defined.

### Promenade Beach SPO Sum-27 & Win 27-28.pdf — CURRENT
- **Naama Bay Promenade Beach Resort**: MISSING → rooms: Superior Garden View (Beach Side), Standard Garden View (Mountain Side)
- Children policy (p.2): adult from 12; child 1 0–11.99 free; child 2 0–5.99 free; child 2 6–11.99 percent of adult 50
- Cancellation: Date changes inside the cancellation policy count as a cancellation and re-booking. No-shows must be paid. No refunds for early departure. The hotel may change the cancellation policy at any time.
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements
- UNCLEAR: No booking window or release period stated.
- UNCLEAR: Period 4/6/9 rule: cancellation up to 10 days prior, but penalty text says within 72 hours — conflicting in the source.

### RedSina Sum-27 BW till 31.01.pdf — CURRENT
- **TUI Magic Life RedSina**: MISSING → rooms: Superior Garden View Room (SGV), Superior Garden View Room (SGTV), Superior Pool View Room (SPV), Superior Sea View Room (SSV), Family Deluxe Garden View Room (DGV), Family Deluxe Pool View Room (DPV), Family Deluxe Sea View Room (DPS)
- Children policy (p.2): adult from 13; 0–2.99 free; child 1 3–12.99 free; child 2 3–5.99 free; child 2 6–12.99 percent of adult 50
- Cancellation: Cancellations in writing to the hotel. Cancellation after the release date: one night charged on boarding basis. Cancellation within 24 hours before arrival or no show: full stay in peak period, 3 nights in other periods.
- Supplier payment: rooming list 2027-02-05, 50% by 2027-02-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: 'Peak period' not defined.

### Safir Waterfalls Winter 26-27 BW till 20.01.pdf — CURRENT
- **Safir Sharm Waterfalls Resort**: MISSING → rooms: Standard Room
- Children policy (p.1): adult from 12; 0–5.99 free; 6–11.99 fixed per night 10
- Cancellation: NOT_IN_DOCUMENT
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements
- UNCLEAR: No cancellation, release or adult-from age stated (12 assumed from 11.99 limit).

### Sea Life Sum-27 BW till 30.04.pdf — CURRENT
- **Charmillion Sea Life**: MISSING → rooms: Standard Room, Pool View, Sea View, Beach Front
- Children policy (p.1): adult from 13; child 1 0–12.99 free
- Cancellation: Non-guaranteed rooms: cancellation after the rooming list (cut-off) or after the deposit payment: 1 night in drop/normal periods, 3 nights in peak periods. No show on arrival day: full stay charged.
- Supplier payment: rooming list 2027-05-05, 50% by 2027-05-10
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Supplier rooming-list / payment dates (agency side)
- UNCLEAR: No second-child rule given.

### Sea Life Win 26-27 BW as of 01.12.pdf — CURRENT
- **Charmillion Sea Life**: MISSING → rooms: Standard Room Garden View, Standard Pool View, Standard Sea View, Standard Beach Front
- Children policy (p.2): adult from 13; 0–1.99 free; child 1 2–12.99 free
- Cancellation: NOT_IN_DOCUMENT
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements
- UNCLEAR: Second child rule is empty in the source (blank bullet).
- UNCLEAR: Meal plan not stated.
- UNCLEAR: No cancellation terms.

### Sheraton Sharm Winter 26-27 SPO.pdf — CURRENT
- **Sheraton Sharm Resort**: MISSING → rooms: Garden View or Garden View Villas, Standard Sea View, Superior Sea View
- Children policy (p.1): adult from 12; child 1 0–11.99 free; child 2 5.99–11.99 percent of adult 50
- Cancellation: Cancellation up to 48 hours prior to arrival via agreed documented method. Within 48 hours or no-show: one night fee incl. room and tax. Date changes inside the policy count as cancellation and re-booking. No refunds for early departure; all originally booked nights are billed.
- NOT_SUPPORTED by the site (kept in the contract record): Gala dinner supplements; Meal plan supplements
- UNCLEAR: First three period rows have inconsistent years/overlaps in the source (27/11/2025, 18/11 overlapping 01/11-27/11, 21/12/2025). Not imported until confirmed.
- UNCLEAR: 2nd child range starts at 05.99 (likely 06.00).
- UNCLEAR: No booking window stated.

### Xperience Hotels Win 26-27 BW till 10.01.pdf — CURRENT
- **Xperience Sea Breeze Resort**: MISSING → rooms: Standard Room, Sea View, Deluxe Room
- **Xperience Kiroseiz Parkland**: MISSING → rooms: Standard Room, Deluxe Room, Junior Suite, Superior Room, Family Room, Grand Family
- **Xperience Kiroseiz Premier**: MISSING → rooms: Standard Room, Deluxe Room, Junior Suite, Superior Room, Family Room
- **Xperience St. George Resort**: MISSING → rooms: Standard Room, Superior Room, Family Room
- Children policy (p.2): adult from 12; child 1 0–11.99 free; child 2 0–5.99 free; child 2 6–11.99 percent of adult 50
- Cancellation: Within release period names cannot be changed; amendments are treated as a new request subject to availability. If the rooming list is not received before the release period, rooms are released automatically. No show or cancellation within 48 hours prior to arrival: one night charged at the listed rates.
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported); Gala dinner supplements
- UNCLEAR: Gala dinner prices assumed per person (column heading not stated).

### Xperience Resorts Sum-27 BW till 02.12.pdf — EXPIRED
- **Xperience Sea Breeze**: MISSING → rooms: Standard Room, Sea View, Deluxe Room
- **Xperience Kiroseiz Parkland**: MISSING → rooms: Standard Room, Deluxe Room, Junior Suite, Superior Room, Family Room, Grand Family
- **Xperience Kiroseiz Premier**: MISSING → rooms: Standard Room, Deluxe Room, Junior Suite, Superior Room, Family Room
- **Xperience St. George**: MISSING → rooms: Standard Room, Superior Room, Family Room
- Children policy (p.2): adult from 12; child 1 0–11.99 free; child 2 0–5.99 free; child 2 6–11.99 percent of adult 50
- Cancellation: Within release period names cannot be changed; amendments are treated as a new request subject to availability. If the rooming list is not received before the release period, rooms are released automatically. No show or cancellation within 48 hours prior to arrival: one night charged at the listed rates.
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported)
- UNCLEAR: Booking window ended 02.12.2026: superseded by 'Xperience Resorts Sum-27 BW till 10.01.pdf' (same travel period, July-Oct rates differ).

### Xperience Resorts Sum-27 BW till 10.01.pdf — CURRENT
- **Xperience Sea Breeze**: MISSING → rooms: Standard Room, Sea View, Deluxe Room
- **Xperience Kiroseiz Parkland**: MISSING → rooms: Standard Room, Deluxe Room, Junior Suite, Superior Room, Family Room, Grand Family
- **Xperience Kiroseiz Premier**: MISSING → rooms: Standard Room, Deluxe Room, Junior Suite, Superior Room, Family Room
- **Xperience St. George**: MISSING → rooms: Standard Room, Superior Room, Family Room
- Children policy (p.2): adult from 12; child 1 0–11.99 free; child 2 0–5.99 free; child 2 6–11.99 percent of adult 50
- Cancellation: Within release period names cannot be changed; amendments are treated as a new request subject to availability. If the rooming list is not received before the release period, rooms are released automatically. No show or cancellation within 48 hours prior to arrival: one night charged at the listed rates.
- NOT_SUPPORTED by the site (kept in the contract record): Single / triple occupancy rates (only the double rate per person is imported)

## Decisions needed

1. Selling markup over the net rates (the importer refuses to run without it).
2. Hotel facts the PDFs do not give: stars, address, photos, descriptions, real room capacities (imported rooms default to 2 adults + 2 children).
3. Single/triple occupancy rates, gala dinners and meal supplements are not modelled by the booking engine yet.
4. Rows marked UNCLEAR above (Sheraton periods, Jaz Mirabel Beach '1620 €', Club Aqua Park '04.01.26').
