import type { PropertySort, PropertyType, RoomSummary } from "@/lib/api/types";
import { parseISODate } from "@/lib/utils";

/** Booking.com-style review word for a Google rating (messages: property.review.*). */
export type ReviewWord = "excellent" | "veryGood" | "good" | "pleasant";

export function reviewWord(rating: number): ReviewWord {
  if (rating >= 4.5) return "excellent";
  if (rating >= 4) return "veryGood";
  if (rating >= 3.5) return "good";
  return "pleasant";
}

/** Cheapest bookable room of a property (the "Recommended for your party" block), or null when none is bookable. */
export function recommendedRoom(rooms: RoomSummary[], guests: number): RoomSummary | null {
  return rooms.filter((r) => r.available !== false).reduce<RoomSummary | null>((best, r) => (!best || stayPrice(r, 1, guests) < stayPrice(best, 1, guests) ? r : best), null);
}

/** Last moment of free cancellation: check-in minus the property's free-cancellation hours. */
export function freeCancellationUntil(checkIn: string | undefined, hours: number | null | undefined): Date | null {
  if (!checkIn || hours == null) return null;
  const d = noon(checkIn);
  d.setHours(d.getHours() - hours);
  return d;
}

/** A "YYYY-MM-DD" date at local noon, so formatting it in the site time zone never moves it to another day. */
export function noon(iso: string): Date {
  const d = parseISODate(iso);
  d.setHours(12);
  return d;
}

/** Search of the Accommodation page (URL query). Shared by the server page and the client search bar. */
export interface AccommodationQuery {
  destination?: string;
  type?: PropertyType;
  stars?: number;
  check_in?: string;
  check_out?: string;
  adults: number;
  children: number;
  free_cancellation: boolean;
  /** Facilities: amenity codes (URL: amenities=wifi,pool). */
  amenities: string[];
  /** Guest rating: minimum Google rating. */
  rating_min?: number;
  /** Price per night (selected currency). */
  price_min?: number;
  price_max?: number;
  sort: PropertySort;
}

/** Guest rating options of the filter: minimum Google rating. */
export const RATING_OPTIONS = [4.5, 4, 3.5] as const;

/** Sort options of the property listing (GET /buildings ?sort=). */
export const PROPERTY_SORTS: PropertySort[] = ["recommended", "price_asc", "price_desc", "stars"];

export function toAccommodationQuery(q: AccommodationQuery): Record<string, string> {
  const out: Record<string, string> = {};
  if (q.destination) out.destination = q.destination;
  if (q.type) out.type = q.type;
  if (q.stars) out.stars = String(q.stars);
  if (q.check_in) out.check_in = q.check_in;
  if (q.check_out) out.check_out = q.check_out;
  out.adults = String(q.adults);
  if (q.children) out.children = String(q.children);
  if (q.free_cancellation) out.free_cancellation = "1";
  if (q.amenities.length) out.amenities = q.amenities.join(",");
  if (q.rating_min) out.rating_min = String(q.rating_min);
  if (q.price_min != null) out.price_min = String(q.price_min);
  if (q.price_max != null) out.price_max = String(q.price_max);
  if (q.sort !== "recommended") out.sort = q.sort;
  return out;
}


/**
 * Headline "from" price of a property tile: the cheapest bookable room priced per room and night, so a per-person
 * rate never reads as a room price. Falls back to the cheapest per-person rate (labelled as such), then to the API's
 * from_price when the listing carries no rooms.
 */
export function tileFromPrice(rooms: RoomSummary[], fallback: number | null): { amount: number; perPerson: boolean } | null {
  const bookable = rooms.filter((r) => r.available !== false);
  const pool = bookable.length ? bookable : rooms;
  const cheapest = (list: RoomSummary[]) => list.reduce<RoomSummary | null>((min, r) => (min === null || r.price_per_night < min.price_per_night ? r : min), null);
  const perRoom = cheapest(pool.filter((r) => r.pricing_mode !== "per_person"));
  if (perRoom) return { amount: perRoom.price_per_night, perPerson: false };
  const perPerson = cheapest(pool);
  if (perPerson) return { amount: perPerson.price_per_night, perPerson: true };
  return fallback != null ? { amount: fallback, perPerson: false } : null;
}

/**
 * Estimated price of a room for the stay: per-room rooms cost the nightly price, per-person rooms the nightly price
 * for each guest it sleeps (the party, up to the room's capacity). The checkout quote has the exact amount.
 */
export function stayPrice(room: RoomSummary, nights: number, guests: number): number {
  // The API prices every night by its own season when dates were searched; the estimate below is only a fallback.
  if (room.stay_price != null) return room.stay_price;
  const persons = room.pricing_mode === "per_person" ? Math.max(1, Math.min(guests, room.max_total)) : 1;
  return room.price_per_night * Math.max(1, nights) * persons;
}

/** The property's rooms marked with a dated search (free units, stay price, why a room is not bookable), bookable first. */
export function mergeStayRooms(rooms: RoomSummary[], found: RoomSummary[]): RoomSummary[] {
  const byId = new Map(found.map((r) => [r.id, r]));
  const marked = rooms.map((r) => {
    const hit = byId.get(r.id);
    return hit ? { ...r, available: hit.available, unavailable_reason: hit.unavailable_reason, unavailable_reasons: hit.unavailable_reasons, few_left: hit.few_left, free_units: hit.free_units, price_per_night: hit.price_per_night, stay_price: hit.stay_price } : r;
  });
  return [...marked.filter((r) => r.available !== false), ...marked.filter((r) => r.available === false)];
}
