import type { TripDetail } from "@/lib/api/types";

/** Nights of a trip (position 0) or of one package stage, spent in a hotel of its destination. */
export interface HotelStage {
  position: number;
  name: string;
  slug: string;
  nights: number;
  /** Days between the travel date and the check-in. */
  offset: number;
}

/** Where the customer can add hotel rooms: the destination of a multi-day trip, or of every package stage with nights. */
export function hotelStages(trip: TripDetail): HotelStage[] {
  if (trip.type === "package") {
    return (trip.stages ?? []).flatMap((s, i) => (s.nights > 0 && s.destination_slug ? [{ position: s.position ?? i + 1, name: s.destination, slug: s.destination_slug, nights: s.nights, offset: (s.start_day ?? 1) - 1 }] : []));
  }
  return trip.type === "multi_day" && trip.nights && trip.destination.slug ? [{ position: 0, name: trip.destination.name, slug: trip.destination.slug, nights: trip.nights, offset: 0 }] : [];
}
