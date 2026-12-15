import {
  Accessibility, AirVent, ArrowUpDown, Baby, Bath, Bike, BusFront, Car, Check, CigaretteOff, ConciergeBell, Coffee, CookingPot, Dumbbell, Fence, Flower2, Gamepad2, Heater, Laptop, Lock, Mountain, PawPrint, Plane, Refrigerator, Shirt, ShowerHead, Sofa, Sparkles, SquareParking, Sun, TreePalm, Trees, Tv, Umbrella, Users, UtensilsCrossed, Vault, WashingMachine, Waves, WavesLadder, Wifi, Wind, Wine, BellRing, type LucideIcon, Fish, Ship, Landmark, BedDouble, UserCheck, Camera, Ticket, Sailboat, Anchor, Compass, Tent, Star,
} from "lucide-react";

/**
 * Icon keys an admin can give an amenity (backend App\Models\Amenity::ICONS; keep both lists in sync).
 * The admin previews (backend amenity-icon component) hold the same lucide paths.
 */
export const AMENITY_ICONS: Record<string, LucideIcon> = {
  wifi: Wifi, pool: WavesLadder, beach: Umbrella, palm: TreePalm, sea_view: Waves,
  breakfast: Coffee, restaurant: UtensilsCrossed, bar: Wine, room_service: BellRing,
  reception: ConciergeBell, shuttle: BusFront, car: Car, plane: Plane, parking: SquareParking,
  spa: Flower2, gym: Dumbbell, kids: Baby, family: Users, games: Gamepad2, bike: Bike,
  air_conditioning: AirVent, heating: Heater, kitchen: CookingPot, minibar: Refrigerator, safe: Vault,
  balcony: Fence, terrace: Sun, garden: Trees, mountain_view: Mountain, tv: Tv,
  workspace: Laptop, elevator: ArrowUpDown, laundry: WashingMachine, ironing: Shirt,
  hairdryer: Wind, bathtub: Bath, shower: ShowerHead, sofa: Sofa, pets: PawPrint,
  accessible: Accessibility, smoke_free: CigaretteOff, lock: Lock, sparkles: Sparkles, check: Check,
  fish: Fish, ship: Ship, landmark: Landmark, bed: BedDouble, guide: UserCheck, camera: Camera,
  ticket: Ticket, sailboat: Sailboat, anchor: Anchor, compass: Compass, tent: Tent, star: Star,
};

export function AmenityIcon({ icon, className }: { icon: string; className?: string }) {
  const Icon = AMENITY_ICONS[icon] ?? Check;
  return <Icon className={className} aria-hidden />;
}

