import type { TripFeature } from "@/lib/api/types";
import { BedDouble, Bus, Camera, CarFront, Fish, Landmark, Mountain, Ship, Ticket, UserCheck, UtensilsCrossed, Waves, type LucideIcon } from "lucide-react";

/** Icons of the admin "Trip card" feature chips. */
export const featureIcons: Record<TripFeature, LucideIcon> = {
  hotel_pickup: Bus,
  snorkeling: Fish,
  diving: Waves,
  boat_trip: Ship,
  museum_visit: Landmark,
  hotel_stay: BedDouble,
  expert_guide: UserCheck,
  meals_included: UtensilsCrossed,
  photo_stops: Camera,
  desert_safari: Mountain,
  private_vehicle: CarFront,
  entry_fees: Ticket,
};
