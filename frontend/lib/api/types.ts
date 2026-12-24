/**
 * Types for the Laravel REST API v1 (docs/ARCHITECTURE.md §5).
 * All money values are EUR (the base currency). The UI converts to the
 * visitor's currency with the rates from GET /meta; when the API also sends a
 * converted amount for `?currency=` we still render from the EUR value so a
 * single code path handles both.
 */

export type Locale = "en" | "it";
export type CurrencyCode = "EUR" | "USD" | "GBP" | "EGP";
export type TripType = "single_day" | "multi_day" | "nile" | "package";
export type ProductKind = "trip" | "nile" | "package";
export type PricingMode = "per_person" | "per_unit";
export type BookingType = "private" | "group";
export type AddonPricingBasis = "per_person" | "per_booking" | "per_unit";
export type TripBadge = "best_seller" | "deposit_only" | "free_cancellation" | "transfers_included";
/** Highlight ribbon on a trip card photo (admin "Trip card" section). */
export type TripCardBadge = "best_seller" | "popular";
/** Card feature chip managed in the admin (Catalogue → Card features): label in the visitor's language and an icon key of AMENITY_ICONS. */
export interface CardFeature {
  code: string;
  label: string;
  icon: string;
}
export type TripSort = "recommended" | "price_asc" | "price_desc" | "rating" | "newest";

/** Laravel API Resource envelope. */
export interface ApiEnvelope<T> {
  data: T;
  meta?: PaginationMeta & Record<string, unknown>;
  links?: Record<string, string | null>;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

/** Laravel 422 error body. */
export interface ApiValidationError {
  message: string;
  errors: Record<string, string[]>;
}

export interface Currency {
  code: CurrencyCode;
  symbol: string;
  /** Units of this currency per 1 EUR (margin already applied). */
  rate_to_eur: number;
  is_enabled: boolean;
}

export interface MediaImage {
  url: string;
  alt: string;
}

export interface DestinationSummary {
  id: number;
  slug: string;
  name: string;
  image: string;
  /** Wide photo behind "Hotels in …" (admin banner image, else the destination image, else a stock banner). */
  banner?: string;
  trips_count: number;
  /** Catalogue PDF uploaded in the admin (absolute URL), viewable at /destinations/{slug}/catalog. */
  catalog_url?: string | null;
}

export interface Destination extends DestinationSummary {
  description: string;
}

export interface Meta {
  currencies: Currency[];
  locales: Locale[];
  destinations: DestinationSummary[];
  /** Active amenities (Facilities filter of the Accommodation page). */
  amenities?: { code: string; label: string; icon: string }[];
  settings: {
    phone: string;
    whatsapp: string;
    email: string;
    default_deposit_percent: number;
    google_rating: number;
    google_reviews_total: number;
    /** Sign in with Google / Apple / Facebook IDs from admin Settings; empty = button hidden. */
    google_client_id: string;
    apple_client_id: string;
    facebook_app_id: string;
    /** Website maps (admin Settings): free OpenStreetMap map (default) or Google Maps. */
    map_provider: MapProvider;
  };
  /** Office contact details and location (GET /meta `contact`). */
  contact: MetaContact | null;
}

export interface MetaContact {
  address: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  email: string;
  whatsapp: string;
}

/** One price period (season). Dates are ISO `YYYY-MM-DD`; with `recurring_yearly` only month/day matter. */
export interface SeasonPrice {
  id: number;
  name: string;
  starts_on: string;
  ends_on: string;
  recurring_yearly: boolean;
  is_active: boolean;
  /** Headline price shown in the "Prices and seasons" table. */
  price: number;
  adult_price?: number | null;
  child_price?: number | null;
  /** `{ [unit_option_id]: price }` for per-unit products. */
  unit_prices?: Record<string, number> | null;
  /** `{ [private_tier_id]: price per person }`. */
  tier_prices?: Record<string, number> | null;
  /** Rooms: price per night. */
  price_per_night?: number | null;
}

export interface UnitOption {
  id: number;
  name: string;
  /** Seats per unit (riders). */
  seats: number;
  price: number;
  max_quantity: number;
  children_allowed: boolean;
}

export interface PrivateTier {
  id: number;
  min_people: number;
  max_people: number;
  price_per_person: number;
}

export interface Addon {
  id: number;
  name: string;
  description: string;
  image?: string | null;
  price: number;
  /** Per-person add-ons: what children up to child_max_age pay instead. */
  child_price?: number | null;
  child_max_age?: number | null;
  /** Children up to this age pay nothing. */
  child_free_max_age?: number | null;
  pricing_basis: AddonPricingBasis;
  required: boolean;
  max_quantity: number;
  booking_types: BookingType[];
}

export interface TimelineItem {
  time_from?: string | null;
  time_to?: string | null;
  title: string;
  description: string;
  place?: string | null;
  transfer_included?: boolean;
}

export interface TimelineDay {
  day_number: number;
  title?: string | null;
  items: TimelineItem[];
}

export interface AvailabilityRules {
  private: { lead_time_hours: number; blackout_dates: string[] } | null;
  group: { weekdays: number[]; dates: string[]; blackout_dates: string[]; lead_time_hours?: number | null } | null;
}

export interface ChildAgeBand {
  from: number;
  to: number;
  /** "free" | "child" (child price) | "adult" (adult price) */
  pays: "free" | "child" | "adult";
}

export interface TripSummary {
  id: number;
  slug: string;
  type: TripType;
  title: string;
  summary: string;
  destination: { slug: string; name: string };
  /** Packages: list of destinations on the route. */
  route?: { name: string; days: number }[];
  image: MediaImage;
  duration_hours?: number | null;
  days?: number | null;
  nights?: number | null;
  /** Not provided by the API yet (null): cards hide the stars. */
  rating: number | null;
  reviews_count: number | null;
  /** Lowest active/future season price (EUR). */
  price_from: number;
  pricing_mode: PricingMode;
  /** For per-unit trips: what a unit is called ("buggy"). */
  unit_label?: string | null;
  booking_types: BookingType[];
  free_cancellation: boolean;
  badges: TripBadge[];
  /** Trips only (packages have none). */
  card_badge?: TripCardBadge | null;
  /** Own ribbon wording from the admin; replaces the label of card_badge. */
  card_badge_text?: string | null;
  /** Up to two feature chips; trips only. */
  card_features?: CardFeature[];
  featured: boolean;
  created_at: string;
  /** Photo slider of the card (cover first). */
  photos?: MediaImage[];
  /** Bookings of the last 30 days ("50+ booked this month"). */
  recent_bookings?: number | null;
  /** Guide language labels ("Italian"). */
  guide_languages?: string[];
  /** Nile cruises: route, best cabin (stars + name) and meal plan. */
  cruise?: { from: string | null; to: string | null; stars: number | null; cabin: string | null; meal: string | null } | null;
}

export interface PackageStage {
  /** 1-based stage position (room_options[].stage_position of its hotel rooms). */
  position?: number;
  destination: string;
  days: number;
  nights: number;
  description: string;
  destination_slug?: string;
  /** 1-based day of the package on which the stage starts. */
  start_day?: number | null;
}

export interface VesselInfo {
  name: string;
  itinerary_from: string;
  itinerary_to: string;
  facilities: { code: string; label: string; icon: string }[];
  meal_type: string;
  /** Cabins are by type only. There is no deck selection (CR-8). */
  cabins: { type: string; stars: number; description: string }[];
}

/** Guest review of a product (client of a completed booking = verified, or added by staff). */
export interface GuestReview {
  id: number;
  author_name: string;
  author_country: string | null;
  rating: number;
  title: string | null;
  body: string;
  locale: string;
  verified: boolean;
  travelled_on: string | null;
  created_at: string | null;
}

export interface GuestReviews {
  average: number | null;
  count: number;
  items: GuestReview[];
}

export type MapProvider = "osm" | "google";

/** Driving path from GET /route: [lat, lng] points, metres, seconds. */
export interface RoutePath {
  path: [number, number][];
  distance_m: number;
  duration_s: number;
}

export interface RouteStop {
  name: string;
  kind: "pickup" | "stop" | "dropoff";
  lat: number | null;
  lng: number | null;
}

export interface TripDetail extends TripSummary {
  description: string;
  gallery: MediaImage[];
  highlights: string[];
  included: string[];
  excluded: string[];
  what_to_bring: string[];
  timeline: TimelineDay[];
  meeting_point: { text: string; lat: number; lng: number; label: string };
  /** Ordered route (pick-up, stops, drop-off); empty when the trip only has a meeting point. */
  route_stops?: RouteStop[];
  guest_reviews?: GuestReviews | null;
  min_persons: number;
  max_persons: number;
  base_price: number;
  base_child_price: number;
  private_tiers: PrivateTier[];
  unit_options: UnitOption[];
  price_list: SeasonPrice[];
  addons: Addon[];
  availability: AvailabilityRules;
  child_age_bands: ChildAgeBand[];
  deposit_percent: number;
  free_cancellation_hours: number;
  /** cancellation_page: the text comes from the Cancellation policy page (the card links to it). */
  policies: { cancellation: string; children: string; terms?: string; cancellation_page?: boolean };
  faq: { question: string; answer: string }[];
  guide_languages: string[];
  vessel?: VesselInfo | null;
  stages?: PackageStage[] | null;
  transfers_included: boolean;
  seo?: { title?: string; description?: string } | null;
  /** Slug of this product's page per language (Italian pages can have their own). */
  slugs?: Record<string, string> | null;
  /** B2.3 optional cabins of a Nile trip. Hotel rooms of other trips and packages come from GET /buildings. */
  room_options: RoomOption[];
}

export interface TripFilters {
  type?: TripType | TripType[];
  destination?: string;
  booking_type?: BookingType;
  pricing_mode?: PricingMode;
  price_min?: number;
  price_max?: number;
  free_cancellation?: boolean;
  sort?: TripSort;
  page?: number;
  per_page?: number;
}

export interface TripQuoteRequest {
  booking_type: BookingType;
  travel_date: string;
  adults: number;
  children: number;
  child_ages: number[];
  units: { unit_option_id: number; quantity: number }[];
  addons: { addon_id: number; quantity: number }[];
  /** B2.3 optional rooms (multi-day, Nile, packages). */
  room_options?: RoomOptionSelection[];
}

export type QuoteLineKind = "adult" | "child" | "child_free" | "unit" | "addon" | "night" | "tier" | "tax" | "room" | "extra_bed" | "cot" | "meal_plan";

export interface QuoteLine {
  kind: QuoteLineKind;
  /** Server-localised label; the UI builds its own when absent. */
  label?: string | null;
  name?: string | null;
  quantity: number;
  unit_price: number;
  total: number;
  age?: number | null;
  /** Multi-room stays: index of the room in `rooms[]` (meta.room_index). */
  room_index?: number | null;
}

export interface QuoteResult {
  currency: "EUR";
  season: { name: string; starts_on?: string | null; ends_on?: string | null } | null;
  lines: QuoteLine[];
  addon_lines: QuoteLine[];
  subtotal: number;
  addons_total: number;
  total: number;
  deposit_percent: number;
  deposit: number;
  balance: number;
  /** Per-person price used for the "2 people: €85 each" hint. */
  per_person_price?: number | null;
  seats_total?: number | null;
  persons: number;
  /** Multi-room stays: one item per room (lines carry `room_index`). */
  rooms?: QuoteRoom[];
}

/** An amenity as shown on the site: label in the visitor's language and an AMENITY_ICONS key. */
export interface AmenityItem {
  code: string;
  label: string;
  icon: string;
  /** Group in the full list (internet, food, wellness...). */
  category: string;
  /** "Top feature": highlighted and listed first. */
  featured: boolean;
}

export interface Building {
  /** Photos uploaded in the admin, in display order (detail only). */
  gallery?: MediaImage[];
  /** Approved guest reviews (detail only). */
  guest_reviews?: GuestReviews | null;
  id: number;
  slug: string;
  name: string;
  type: string;
  stars: number;
  location: string;
  address: string;
  lat: number;
  lng: number;
  description: string;
  amenities: string[];
  amenity_items: AmenityItem[];
  check_in_from: string;
  check_out_until: string;
  cancellation_policy: string;
  taxes_included: boolean;
  tax_per_night: number;
  deposit_percent: number;
  image: MediaImage;
  /** Destination slug of the property (area photos on the property page). */
  destination_slug?: string;
  /** Google rating of the property (null when it has no Google place). */
  google?: { rating: number | null; total: number } | null;
}

export interface RoomSummary {
  id: number;
  name: string;
  /** Night-by-night price of the searched stay (EUR) from the API; null without dates. */
  stay_price?: number | null;
  room_type: string;
  type_label: string;
  building: Pick<Building, "slug" | "name" | "stars" | "location" | "taxes_included"> & { lat?: number | null; lng?: number | null };
  image: MediaImage;
  max_adults: number;
  max_children: number;
  max_total: number;
  beds: number;
  bed_label: string;
  size_m2: number;
  view?: string | null;
  amenities: string[];
  amenity_items: AmenityItem[];
  price_per_night: number;
  /** CR-2: true when the building has taxes_included. */
  tax_included: boolean;
  /** EUR per night charged on top when tax_included is false. */
  tax_per_night?: number | null;
  free_cancellation: boolean;
  /** Free cancellation up to this many hours before check-in (null/undefined: unknown or none). */
  free_cancellation_hours?: number | null;
  breakfast_included: boolean;
  few_left: boolean;
  min_nights: number;
  max_nights: number;
  /** Room number in the building ("102"). */
  number?: string | null;
  pricing_mode?: "per_room" | "per_person";
  /**
   * B2.4: with dates / guests the listing also returns rooms that cannot be booked.
   * `false` = not bookable for the searched stay (undefined on older payloads and saved favourites = bookable).
   */
  available?: boolean;
  unavailable_reason?: UnavailableReason | null;
  unavailable_reasons?: UnavailableReason[];
  /** Identical units of this room, and how many are free for the searched stay (the whole stock without dates). */
  units?: number;
  free_units?: number;
  /** Extra beds / cots the room offers (price per night per bed/cot, EUR; null when none). */
  extra_beds?: { max: number; price: number | null };
  cots?: { max: number; price: number | null };
  /** Meal plans the room offers (admin): the included one first, the others with a supplement per guest per night (EUR). */
  meal_plans?: MealPlanOption[];
}

export interface MealPlanOption {
  id: number;
  code: string;
  name: string;
  description: string | null;
  included: boolean;
  adult_price: number;
  child_price: number;
}

export type UnavailableReason = "booked" | "closed" | "min_stay" | "capacity";

export type PropertyType = "hotel" | "apartment" | "villa" | "hostel";
export const PROPERTY_TYPES: PropertyType[] = ["hotel", "apartment", "villa", "hostel"];
export type PropertySort = "recommended" | "price_asc" | "price_desc" | "stars";

/** GET /buildings item: one property of the Accommodation page with its matching rooms (bookable first). */
export interface PropertySummary {
  id: number;
  slug: string;
  name: string;
  type: string;
  type_label: string;
  stars: number;
  /** Destination name (or the address when the building has no destination). */
  location: string;
  destination_slug: string;
  address: string;
  lat: number | null;
  lng: number | null;
  image: MediaImage;
  taxes_included: boolean;
  /** EUR per night charged on top when taxes_included is false. */
  tax_per_night: number | null;
  google: { rating: number | null; total: number } | null;
  summary: string | null;
  amenities: string[];
  /** Free cancellation up to this many hours before check-in (null: no free cancellation). */
  free_cancellation_hours: number | null;
  rooms_count: number;
  available_count: number;
  /** Cheapest bookable room (EUR per night), or the cheapest room when none is bookable. */
  from_price: number | null;
  room_types: { room_type: string; label: string; count: number; from_price: number | null }[];
  rooms: RoomSummary[];
  /** Admin "Listing badge" on the photo. */
  card_badge?: PropertyBadge | null;
  /** Amenities with their icon keys (AmenityIcon), in the admin's order. */
  amenity_items?: { label: string; icon: string }[];
  /** Photo carousel of the card: the cover, then the gallery. */
  photos?: MediaImage[];
}

export type PropertyBadge = "best_seller" | "popular" | "great_value";

export interface PropertyFilters {
  destination?: string;
  type?: PropertyType;
  stars?: number;
  check_in?: string;
  check_out?: string;
  adults?: number;
  children?: number;
  price_min?: number;
  price_max?: number;
  free_cancellation?: boolean;
  only_available?: boolean;
  /** Amenity codes the property must all have (Facilities). */
  amenities?: string[];
  /** Minimum Google rating (Guest rating). */
  rating_min?: number;
  sort?: PropertySort;
  page?: number;
  per_page?: number;
}

/** GET /rooms?group_by=building item. */
export interface RoomGroup {
  building: RoomSummary["building"];
  available_count: number;
  rooms: RoomSummary[];
}

export interface RoomDetail extends RoomSummary {
  description: string;
  gallery: MediaImage[];
  price_list: SeasonPrice[];
  building_detail: Building;
  other_rooms: RoomSummary[];
  child_policy: string;
  extra_bed_price: number;
  deposit_percent: number;
}

export interface RoomFilters {
  destination?: string;
  building?: string;
  check_in?: string;
  check_out?: string;
  adults?: number;
  children?: number;
  free_cancellation?: boolean;
  sort?: "recommended" | "price_asc" | "price_desc" | "rating";
  page?: number;
  /** B2.4: group the page by building. */
  group_by?: "building";
}

/** One room of a multi-room stay (B2.1): every guest is allocated to exactly one room. */
export interface RoomAllocation {
  room_id: number;
  adults: number;
  children_ages: number[];
  extra_beds: number;
  cots: number;
  /** Chosen meal plan (null: the room's included plan). */
  meal_plan_id?: number | null;
}

export interface RoomQuoteRequest {
  /** Single room (v2.3 payload). */
  room_id?: number;
  check_in: string;
  check_out: string;
  adults: number;
  children: number;
  child_ages: number[];
  extra_beds?: number;
  cots?: number;
  meal_plan_id?: number | null;
  /** Several rooms of one building (B2.1). */
  rooms?: RoomAllocation[];
}

/** Quote `rooms[]` context item (per room totals). */
export interface QuoteRoom {
  index: number;
  room_id: number;
  name: string;
  number: string | null;
  adults: number;
  children_ages: number[];
  extra_beds: number;
  cots: number;
  meal_plan?: { id: number; code: string; name: string } | null;
  nights: number;
  room_total: number;
  extras_total: number;
  total: number;
}

export interface RoomQuoteResult extends QuoteResult {
  nights: number;
  tax_included: boolean;
}

/** GET /rooms/combinations item. */
export interface RoomCombination {
  rooms_count: number;
  capacity: number;
  total: number;
  tax_included: boolean;
  rooms: {
    room_id: number;
    name: string;
    number: string | null;
    room_type: string;
    capacity: { max_adults: number; max_children: number; max_total: number };
    adults: number;
    children_ages: number[];
    /** Extra beds / cots the suggestion uses for this room (newer API; absent = 0, `request.rooms` may carry them too). */
    extra_beds?: number;
    cots?: number;
    total: number;
  }[];
  /** Ready for /rooms/quote and /bookings; `extra_beds` / `cots` may be missing on older payloads. */
  request: { check_in: string; check_out: string; rooms: (Omit<RoomAllocation, "extra_beds" | "cots"> & { extra_beds?: number; cots?: number })[] };
}

export interface RoomCombinations {
  combinations: RoomCombination[];
  message: string | null;
  nights: number;
}

/** Optional room of a multi-day trip, Nile trip or package stage (B2.3). */
export interface RoomOption {
  id: number;
  stage_position: number | null;
  unit_type: "room" | "suite" | "cabin" | "villa" | "tent" | (string & {});
  unit_type_label: string;
  name: string;
  stars: number;
  pricing_mode: "per_room" | "per_person";
  price_period: "per_night" | "per_stay";
  /** EUR, nationality group base price. */
  price: number;
  nights: number;
  capacity: { max_adults: number; max_children: number; max_total: number };
  max_quantity: number;
}

/** room_options[] item of a trip / package quote or booking: a Nile cabin, or a hotel room of the destination. */
export interface RoomOptionSelection {
  room_option_id?: number;
  room_id?: number;
  /** Package stage of the hotel room (0 for trips). */
  stage_position?: number;
  adults: number;
  children_ages: number[];
  extra_beds?: number;
  cots?: number;
  meal_plan_id?: number | null;
}

export interface GoogleReview {
  id: string;
  author_name: string;
  author_photo_url?: string | null;
  author_country?: string | null;
  rating: number;
  text: string;
  language: string;
  relative_time: string;
  published_at: string;
}

export interface GoogleReviews {
  rating: number;
  total: number;
  write_review_url: string;
  reviews_url: string;
  reviews: GoogleReview[];
}

export interface HeroSlide {
  id: number;
  image: string;
  alt: string;
}

export type OfferTheme = "ocean" | "navy" | "sunset";

export interface Offer {
  id: number;
  title: string;
  subtitle: string | null;
  cta_label: string;
  link: string;
  theme: OfferTheme;
  badge: string | null;
  image: string | null;
}

export interface HomeData {
  hero_stats: { rating: number; reviews_total: number; deposit_percent: number };
  hero_slides: HeroSlide[];
  offers: Offer[];
  featured_trips: TripSummary[];
  packages: TripSummary[];
  rooms: RoomSummary[];
  nile: TripSummary[];
  destinations: DestinationSummary[];
  google_reviews: GoogleReviews;
}

export interface Traveller {
  first_name: string;
  last_name: string;
  type: "adult" | "child";
  age?: number | null;
}

export interface CreateBookingRequest {
  service_type: "trip" | "room";
  product_slug?: string;
  room_id?: number;
  booking_type?: BookingType;
  travel_date?: string;
  check_in?: string;
  check_out?: string;
  adults: number;
  children: number;
  child_ages: number[];
  units: { unit_option_id: number; quantity: number }[];
  addons: { addon_id: number; quantity: number }[];
  lead: { name: string; email: string; phone: string; country?: string };
  travellers: Traveller[];
  notes?: string;
  pickup_hotel?: string;
  locale: Locale;
  currency: CurrencyCode;
  /** Set for packages: the booking is created with `package_slug`. */
  product_type?: TripType;
  /** ISO-2 nationality of the booker (required by POST /bookings, CR-10). */
  nationality_code: string;
  /** Promo code checked with POST /coupons/validate; applied again by the server (422 on coupon_code when invalid). */
  coupon_code?: string;
  /** Accommodation: several rooms of one building (B2.1). */
  rooms?: RoomAllocation[];
  /** Single room: extra beds / cots. */
  extra_beds?: number;
  cots?: number;
  meal_plan_id?: number | null;
  /** Trips / packages: optional rooms (B2.3). */
  room_options?: RoomOptionSelection[];
}

/** BookingResource `rooms[]` item (accommodation rooms and optional trip / package rooms). */
export interface BookingRoom {
  room_id: number | null;
  room_option_id: number | null;
  stage_position: number | null;
  name: string;
  number: string | null;
  adults: number;
  children_ages: number[];
  extra_beds: number;
  cots: number;
  meal_plan?: { id: number | null; name: string } | null;
  nights: number;
  total: number;
  /** Partner bookings: the customers in this room (PartnerCustomer.id). */
  traveler_ids?: number[];
}

/** Service types known by the coupon rules (backend App\Enums\ServiceType). */
export type CouponServiceType = "trip" | "nile_trip" | "package" | "transfer" | "accommodation";

/** POST /coupons/validate */
export interface CouponCheck {
  valid: boolean;
  code: string;
  discount_type: "percent" | "fixed" | null;
  value: number | null;
  discount_eur: number;
  message: string;
}

/** BookingResource `cancellation` block (POST /bookings/{reference}/cancellation-request). */
export interface BookingCancellation {
  can_request: boolean;
  requested_at: string | null;
  reason: string | null;
  status: "pending" | "approved" | "declined" | null;
  decided_at: string | null;
  decision_note: string | null;
  /** EUR; null when not decided yet (or hidden from this viewer). */
  refund_amount: number | null;
}

export interface BookingTotals {
  total: number;
  deposit: number;
  balance: number;
  currency: CurrencyCode;
  /** Totals converted to `currency` with the rate frozen at booking time. */
  total_converted: number;
  deposit_converted: number;
  exchange_rate: number;
}

/** Booking lifecycle (SRS 12.1, backend App\Enums\BookingStatus). */
export type BookingStatus = "awaiting_payment" | "awaiting_receipt_review" | "confirmed" | "fully_paid" | "completed" | "cancelled" | "refunded";
/** Backend App\Enums\PaymentStatus. */
export type PaymentStatus = "awaiting_payment" | "awaiting_receipt_review" | "proof_rejected" | "deposit_paid" | "fully_paid" | "failed" | "refunded" | "partially_refunded";

/**
 * BookingResource `payments[]` row. `amount` is EUR; refunds have `type: "refund"` (positive amount,
 * `parent_payment_id` = the refunded payment when the API sends it). Status: App\Enums\PaymentRecordStatus.
 */
export interface BookingPayment {
  type: "deposit" | "balance" | "refund" | (string & {});
  status: "pending" | "succeeded" | "failed" | "refunded" | (string & {});
  amount: number;
  currency: string | null;
  amount_in_currency: number | null;
  method: string | null;
  paid_at: string | null;
  parent_payment_id: number | null;
}

/** Payment return state on /booking/[reference]?payment= (hosted checkout and PayPal return). */
export type PaymentReturn = "success" | "cancel" | "pending" | "failed";

export interface CreateBookingResponse {
  reference: string;
  status: BookingStatus;
  payment_status?: PaymentStatus;
  totals: BookingTotals;
  payment_options: { code: string; name: string; type: "online" | "manual" }[];
  access_token?: string;
}

export interface BookingDetail extends CreateBookingResponse {
  service_type: "trip" | "room";
  product_title: string;
  product_image?: string | null;
  booking_type?: BookingType | null;
  travel_date?: string | null;
  check_in?: string | null;
  check_out?: string | null;
  /** Stays: the property, offered as the drop-off of a separate airport transfer. */
  stay_location?: { name: string; lat: number; lng: number } | null;
  adults: number;
  children: number;
  lead: { name: string; email: string; phone: string };
  season_name?: string | null;
  lines: QuoteLine[];
  travellers?: Traveller[];
  /** ISO date-time the deposit is due by (derived from created_at + 48 h when absent). */
  payment_due_at?: string | null;
  coupon_code?: string | null;
  cancellation?: BookingCancellation | null;
  /** YYYY-MM-DD the balance is due by (null when nothing is left to pay later). */
  balance_due_on?: string | null;
  /** The voucher PDF can be downloaded (deposit paid: confirmed / fully paid / completed). */
  voucher_available?: boolean;
  /** End client of a partner booking: totals and payments are not shown. */
  prices_hidden?: boolean;
  payments?: BookingPayment[];
  /** payment_summary in EUR (null when hidden). */
  paid?: number | null;
  due?: number | null;
  /** Rooms of the booking (multi-room stays, optional trip rooms). */
  rooms?: BookingRoom[];
  /** The client can review the booking once completed (one review, approved by staff). */
  review?: { can_review: boolean; status: string | null } | null;
  created_at: string;
}

export type UserRole = "customer" | "partner" | "super_admin" | "agent" | "editor" | "admin";
export type PartnerStatus = "pending" | "active" | "suspended";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  phone?: string | null;
  locale?: Locale | null;
  currency?: CurrencyCode | null;
  /** ISO-2 nationality saved on the account (CR-10). */
  nationality_code?: string | null;
  partner?: { id: number; company: string; status: PartnerStatus; show_retail_price: boolean } | null;
}

export interface PartnerApplication {
  company: string;
  contact_name: string;
  email: string;
  phone: string;
  country: string;
  website?: string;
  tax_number?: string;
  business_type: "agency" | "hotel" | "tour_operator" | "other";
  message?: string;
  /** The API creates the partner user account at the same time. */
  password: string;
  password_confirmation: string;
}

export interface TransferHub {
  /** Mock hubs: a short code; API hubs: the hub id as a string. */
  code: string;
  name: string;
  /** City / destination the hub serves (e.g. "Sharm El Sheikh"), shown under the name. */
  city?: string;
  /** Hub kind from the API: airport, port, city... */
  type?: string;
  id?: number;
  /** API only: known destinations (fixed routes) with coordinates. */
  places?: { name: string; lat: number; lng: number }[];
  /** Pick-up point (route preview origin, Places Autocomplete bias). */
  lat?: number | null;
  lng?: number | null;
  /** Service radius in km (Places Autocomplete bias). */
  radius_km?: number | null;
  vehicle_type_ids?: number[] | null;
  /** API only: optional extras (child seat, extra stop...) priced per booking. */
  extras?: TransferExtra[];
  /** API only: minimum notice before the pick-up, in hours. */
  min_notice_hours?: number | null;
}

export interface TransferExtra {
  code: string;
  label: string;
  /** Price in EUR. */
  price: number;
}

export interface TransferVehicle {
  /** "sedan" | "minivan" | "van" for mocks; the vehicle type id (string) for the API. */
  code: string;
  name: string;
  capacity?: number | null;
  /** API only: standard bags the vehicle takes. */
  luggage?: number | null;
  /** API only: vehicle photo. */
  image?: string | null;
}

export interface TransferCatalog {
  hubs: TransferHub[];
  vehicles: TransferVehicle[];
  /** true when hubs/vehicles come from GET /transfers/hubs|vehicles. */
  live: boolean;
}

export interface TransferQuoteRequest {
  hub: string;
  destination: string;
  vehicle: string;
  date: string;
  passengers?: number;
  /** Coordinates of a picked suggestion (fixed-price place or hotel), so it can be priced. */
  point?: { lat: number; lng: number } | null;
}

/** GET /search/suggest scopes (one per search field). */
export type SuggestScope = "trips" | "nile" | "packages" | "stays" | "transfer_from" | "transfer_to";

export interface SuggestItem {
  type: "destination" | "hotel" | "trip" | "package" | "hub" | "place";
  value: string;
  label: string;
  /** "Naama Bay, Sharm El Sheikh, Egypt" */
  location: string;
  meta: { trips_count?: number; stars?: number; lat?: number | null; lng?: number | null; fixed_price?: boolean; trip_type?: string; hub_type?: string };
}

export interface SuggestGroup {
  key: "destinations" | "hotels" | "trips" | "nile_trips" | "packages" | "hubs" | "places";
  items: SuggestItem[];
}

/** Full transfer quote for the booking page (POST /transfers/quote). */
export interface TransferBookingQuoteRequest {
  hub: string;
  vehicle: string;
  destination: { name: string; lat: number; lng: number };
  pickup_at: string;
  round_trip: boolean;
  return_at?: string;
  passengers: number;
  luggage: number;
  extras: string[];
  flight_number?: string;
}

export interface TransferBookingQuote {
  total: number;
  deposit: number;
  distance_km: number;
  duration_minutes: number;
  /** true when the distance is a straight-line estimate (no live maps service): the price is an estimate. */
  estimated: boolean;
  lines: { label: string; quantity: number; total: number; type: string }[];
}

export interface TransferBookingRequest {
  quote: TransferBookingQuoteRequest;
  lead: { name: string; email: string; phone: string };
  notes?: string;
  nationality_code: string;
}

export interface TransferQuoteResult {
  price: number;
  currency: "EUR";
  vehicle: string;
  distance_km: number;
  duration_minutes: number;
}

/* ------------------------------------------------------------------ account, payments, contact
 * Calls that must never crash the page resolve to `Settled<T>`: "error" means the API
 * could not be reached (network error, timeout, 5xx, unexpected 404); the UI then shows
 * an error state with alternatives (WhatsApp, email). 401/403/409/422/429 still throw.
 */

export type Settled<T> = { status: "ok"; data: T } | { status: "error" };

/** GET /me/bookings item. Same shape as BookingDetail, list subset. */
export type MyBooking = BookingDetail;

export interface ProfileUpdate {
  name: string;
  phone?: string;
  locale: Locale;
  currency: CurrencyCode;
  newsletter?: boolean;
  nationality_code?: string | null;
}

export interface PasswordUpdate {
  current_password: string;
  password: string;
  password_confirmation: string;
}

/* ------------------------------------------------------------------ nationality (CR-10) */

export interface NationalityGroup {
  id: number;
  code: string;
  name: string;
  is_default: boolean;
}

export interface Country {
  code: string;
  name: string;
  group: NationalityGroup;
}

/** GET /nationalities */
export interface Nationalities {
  countries: Country[];
  /** ISO-2 detected from the connection (CF-IPCountry / X-Country-Code), when known. */
  detected: string | null;
  detected_group: NationalityGroup | null;
  default_group: NationalityGroup | null;
  groups: NationalityGroup[];
}

/* ------------------------------------------------------------------ partner panel (CR-11..CR-15) */

export type CommissionSource = "partner_override" | "global_setting" | "none";
export type CommissionCategory = "single_day_trips" | "multi_day_trips" | "nile_trips" | "packages" | "transfers";
export type CatalogueService = CommissionCategory | "accommodation";

export interface PartnerCommission {
  category: CommissionCategory;
  label: string;
  percent: number;
  source: CommissionSource;
  standard_percent: number;
  override_percent: number | null;
}

export interface PartnerKpis {
  bookings_month: number;
  sales_month: number;
  commission_earned_month: number;
  balance_due: number;
  pending_proofs: number;
}

export interface PartnerBooking {
  reference: string;
  service_type: string;
  product_title: string;
  travel_date: string | null;
  lead_name: string;
  nationality_code: string | null;
  partner_total: number;
  retail_total: number;
  paid: number;
  balance: number;
  balance_due_on: string | null;
  status: BookingStatus;
  payment_status: PaymentStatus;
  created_at: string;
}

export interface PartnerDashboard {
  kpis: PartnerKpis;
  commissions: PartnerCommission[];
  recent_bookings: PartnerBooking[];
}

export interface PartnerStatement {
  id: number;
  period: string;
  period_start: string;
  period_end: string;
  bookings_count: number;
  retail_total: number;
  commission_amount: number;
  partner_total: number;
  paid: number;
  balance: number;
  status: "open" | "paid" | "overdue";
  pdf_url?: string | null;
  excel_url?: string | null;
}

export interface PartnerPriceRow {
  service: CatalogueService | string;
  service_type: string;
  title: string;
  slug: string | null;
  /** "base" (outside every season), "season" (one season of the client's group) or "from" (computed packages). */
  row_type: "base" | "season" | "from";
  season: string | null;
  starts_on: string | null;
  ends_on: string | null;
  pricing_mode: string | null;
  retail_price: number;
  partner_price: number;
  commission: { percent: number; source: CommissionSource };
  nationality_group: NationalityGroup | null;
  release_days: number | null;
  /** Trips release by the hour; release_days is the same period in whole days. */
  release_hours?: number | null;
  unit_label: string | null;
  details: PartnerPrices | null;
}

export interface PartnerProfile {
  company: string;
  tax_number: string | null;
  contact_name: string;
  email: string;
  phone: string | null;
  country: string | null;
  website: string | null;
  status: PartnerStatus;
  notify_bookings: boolean;
  notify_statements: boolean;
  price_list_enabled?: boolean;
  show_retail_price?: boolean;
  /** Days after a booking to pay its balance; null: the general rule. */
  balance_due_days?: number | null;
  commissions?: PartnerCommission[];
}

export type PartnerProductType = "trip" | "package" | "room" | "transfer";

/** One price for the client (customer) and for the partner, EUR. */
export interface PartnerPricePair {
  customer: number;
  partner: number;
}

/** Price of a child age range; no ages = the product's single child price. `position`: only the 1st, 2nd… child. */
export interface PartnerChildPrice extends PartnerPricePair {
  min_age: number | null;
  max_age: number | null;
  position: number | null;
}

/** Every price of a product on a date (or its base prices). */
export interface PartnerPrices {
  adult: PartnerPricePair | null;
  children: PartnerChildPrice[];
  tiers: (PartnerPricePair & { id: number; min_people: number; max_people: number | null; children: PartnerChildPrice[] })[];
  units: (PartnerPricePair & { id: number; name: string; seats: number })[];
  addons: (PartnerPricePair & { id: number; name: string; pricing_basis: AddonPricingBasis; child: PartnerPricePair | null; child_max_age: number | null; child_free_max_age: number | null })[];
  meal_plans: { id: number; name: string; included: boolean; adult: PartnerPricePair; child: PartnerPricePair }[];
  extra_bed: PartnerPricePair | null;
  cot: PartnerPricePair | null;
}

export interface PartnerRoomFacts {
  name: string;
  max_adults: number;
  max_children: number;
  max_total: number;
  beds: number | null;
  size_m2: number | null;
  view: string | null;
  pricing_mode: "per_room" | "per_person";
  meal_plans: { name: string; included: boolean; adult_price: number }[];
  building: { id: number; slug: string; name: string; type: string; stars: number; address: string; image: string; taxes_included: boolean; amenities: { code: string; label: string; icon: string }[] };
}

/** GET /partner/catalogue item. */
export interface PartnerCatalogueItem {
  service: CatalogueService;
  service_type: string;
  product_type: PartnerProductType;
  id: number;
  slug: string | null;
  title: string;
  subtitle: string | null;
  cover_image: string | null;
  price_unit: string | null;
  /** "from": lowest price of the active/upcoming seasons (no date chosen); "date": the chosen date's price. */
  price_basis: "from" | "date";
  /** Season of the chosen date (null: base price, or no date chosen). */
  season: string | null;
  customer_price: number;
  partner_price: number;
  commission: { percent: number; source: CommissionSource };
  nationality_group: NationalityGroup | null;
  hub_id: number | null;
  vehicle_type_id: number | null;
  location: { lat: number; lng: number } | null;
  features: CardFeature[];
  badge: string | null;
  duration_hours: number | null;
  days: number | null;
  nights: number | null;
  max_persons: number | null;
  unit_label: string | null;
  booking_types: BookingType[];
  /** Packages: destinations in order. */
  route: string[];
  free_cancellation_hours: number | null;
  /** Partners book at least this many days before the service. */
  release_days: number | null;
  /** Trips release by the hour; release_days is the same period in whole days. */
  release_hours?: number | null;
  deposit_percent: number | null;
  room: PartnerRoomFacts | null;
  /** Only when one product is asked for (`id`). */
  prices: PartnerPrices | null;
}

export interface PartnerCatalogueFilters {
  service: CatalogueService;
  nationality: string;
  destination?: string;
  q?: string;
  date?: string;
  /** One product of the service, with its full price breakdown. */
  id?: number;
}

export interface PartnerTransferFields {
  hub_id: number;
  vehicle_type_id: number;
  destination: { name: string; lat: number; lng: number };
  pickup_at: string;
  passengers: number;
  round_trip?: boolean;
  return_at?: string;
  flight_number?: string;
  luggage?: number;
  extras?: string[];
}

/** POST /partner/quotes */
export interface PartnerQuoteRequest {
  product_type: PartnerProductType;
  slug?: string;
  id?: number;
  nationality_code: string;
  booking_type?: BookingType;
  travel_date?: string;
  check_in?: string;
  check_out?: string;
  adults?: number;
  children?: number;
  child_ages?: number[];
  units?: { unit_option_id: number; quantity: number }[];
  addons?: { addon_id: number; quantity: number }[];
  transfer?: PartnerTransferFields;
  /** Trips / packages: optional rooms (B2.3). */
  room_options?: RoomOptionSelection[];
  /** Accommodation: several rooms of one building with the allocation (B2.1); `id` is then not needed. */
  rooms?: RoomAllocation[];
}

export interface PartnerQuoteLine {
  type: string;
  label: string;
  quantity: number;
  unit_price: number;
  total: number;
  partner_unit_price: number;
  partner_total: number;
  commission_percent: number;
  /** Multi-room stays: index of the room in `rooms[]` (meta.room_index). */
  room_index?: number | null;
}

export interface PartnerQuote {
  valid: boolean;
  season_name: string | null;
  nationality: { code: string; group: NationalityGroup | null };
  lines: PartnerQuoteLine[];
  retail_total: number;
  partner_total: number;
  commission_amount: number;
  commission_percent: number;
  commission_source: CommissionSource;
  deposit_percent: number;
  deposit_amount: number;
  balance_amount: number;
  /** YYYY-MM-DD; null when there is no balance or no service date. */
  balance_due_on: string | null;
  nights?: number;
  /** Multi-room stays: one item per room (lines carry `room_index`). */
  rooms?: QuoteRoom[];
}

/** POST /partner/bookings */
export interface PartnerBookingRequest extends PartnerQuoteRequest {
  lead: { name: string; email: string; phone?: string };
  coupon_code?: string;
  travelers?: { first_name: string; last_name: string; type: "adult" | "child"; age?: number | null; nationality?: string; passport_number?: string; email?: string; phone?: string }[];
  payment_method?: string;
  /** The whole partner total now instead of the deposit. */
  pay_in_full?: boolean;
  notes?: string;
}

/** One customer of a partner booking. */
export interface PartnerCustomer {
  id?: number;
  first_name: string;
  last_name: string;
  type: string;
  age: number | null;
  nationality: string | null;
  passport_number: string | null;
  email: string | null;
  phone: string | null;
}

/** BookingResource as seen by the partner who made it (partner totals included). */
/** Review QR code of a booking (GET /bookings/{reference} as its partner). */
export interface PartnerReviewInvite {
  state: "open" | "too_early" | "full" | "unavailable";
  opens_on: string | null;
  received: number;
  limit: number;
  url: string;
  /** PNG data URI. */
  qr_code: string;
}

/** GET /review-invites/{reference}/{code}: the public review page of a booking. */
export interface ReviewInvitePage {
  state: PartnerReviewInvite["state"];
  opens_on: string | null;
  product: { title: string } | null;
  image: string | null;
}

export interface PartnerTransferInfo {
  from: string | null;
  destination: { name: string };
  pickup_at: string;
  return_at: string | null;
  passengers: number;
  luggage: number | null;
  flight_number: string | null;
  vehicle: string | null;
}

export interface PartnerBookingDetail {
  reference: string;
  access_token?: string;
  status: BookingStatus;
  payment_status: PaymentStatus;
  service_type: string;
  booking_type: BookingType | null;
  season_name: string | null;
  nationality: { code: string | null; group: NationalityGroup | null };
  product_title: string;
  travel_date: string | null;
  check_in: string | null;
  check_out: string | null;
  lead: { name: string; email: string; phone: string };
  adults: number;
  children: number;
  travellers: PartnerCustomer[];
  product_image: string | null;
  /** What the customers need on the day. */
  route_stops: RouteStop[];
  meeting_point: string | null;
  cancellation_policy: string | null;
  building: { name: string; stars: number; address: string; check_in_from: string | null; check_out_until: string | null } | null;
  lines: { label: string; quantity: number; unit_price: number; total: number; partner_unit_price?: number; partner_total?: number }[];
  totals: {
    retail_total: number;
    total: number;
    partner_total: number;
    commission_amount: number;
    commission_percent: number | null;
    commission_source: CommissionSource | null;
    deposit_percent: number;
    deposit_amount: number;
    balance_amount: number;
  };
  paid: number;
  due: number;
  balance_due_on: string | null;
  voucher_available: boolean;
  payments: BookingPayment[];
  payment_options: { id?: number; code?: string; type?: string; name: string; proof_required?: boolean }[];
  transfer: PartnerTransferInfo | null;
  /** What was booked, without prices: units (buggies) and add-ons / extras. */
  items: { name: string; quantity: number }[];
  pickup_hotel: string | null;
  /** Requests typed with the booking, without the pick-up hotel. */
  requests: string | null;
  /** Currency chosen when booking (payment amounts). */
  currency: CurrencyCode;
  review_invite: PartnerReviewInvite | null;
  /** Rooms of the booking (multi-room stays, optional trip rooms). */
  rooms: BookingRoom[];
  coupon_code?: string | null;
  cancellation?: BookingCancellation | null;
  created_at: string;
}

export interface PaymentMethod {
  id: number;
  type: "online" | "manual";
  name: string;
  instructions: string | null;
  account_details: Record<string, string>;
  currencies: CurrencyCode[];
  proof_required: boolean;
  surcharge_percent: number;
  code?: string | null;
  /** Hours after booking within which a manual payment must arrive. */
  deadline_hours?: number | null;
  /** Server-computed amount due now incl. surcharge (EUR + booking currency). */
  amount_due?: { amount_eur: number; amount: number; currency: CurrencyCode } | null;
}

export interface ProofUpload {
  files: File[];
  transaction_number: string;
  transfer_date: string;
  amount: number;
  sender_name: string;
}

export interface ContactRequest {
  name: string;
  email: string;
  phone?: string;
  subject: "booking" | "trip" | "partner" | "other";
  booking_reference?: string;
  message: string;
}

/** GET /bookings/{reference}/recommendations: "Complete your trip" sections, ranked, with the booking's dates and party. */
export type BookingRecommendation =
  | {
      kind: "transfer";
      destination: { slug: string; name: string };
      transfer: { hub_id: number; hub_name: string; to: { name: string; lat: number; lng: number } | null; date: string; return_date: string | null; passengers: number };
    }
  | { kind: "stays"; destination: { slug: string; name: string }; prefill: { check_in: string; check_out: string; adults: number; children: number }; items: PropertySummary[] }
  | { kind: "trips"; destination: { slug: string; name: string }; prefill: { date: string; adults: number; children: number }; items: TripSummary[] };
