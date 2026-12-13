<?php

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

/** Icon + label highlights shown on a trip card (the website owns the icons and translations). */
enum TripFeature: string
{
    use HasOptions;

    /** Cards show at most this many. */
    public const CARD_LIMIT = 3;

    case HotelPickup = 'hotel_pickup';
    case Snorkeling = 'snorkeling';
    case Diving = 'diving';
    case BoatTrip = 'boat_trip';
    case MuseumVisit = 'museum_visit';
    case HotelStay = 'hotel_stay';
    case ExpertGuide = 'expert_guide';
    case MealsIncluded = 'meals_included';
    case PhotoStops = 'photo_stops';
    case DesertSafari = 'desert_safari';
    case PrivateVehicle = 'private_vehicle';
    case EntryFees = 'entry_fees';

    public function label(): string
    {
        return match ($this) {
            self::HotelPickup => 'Hotel pickup',
            self::Snorkeling => 'Snorkeling',
            self::Diving => 'Diving',
            self::BoatTrip => 'Boat trip',
            self::MuseumVisit => 'Museum visit',
            self::HotelStay => 'Hotel stay',
            self::ExpertGuide => 'Expert guide',
            self::MealsIncluded => 'Meals included',
            self::PhotoStops => 'Photo stops',
            self::DesertSafari => 'Desert safari',
            self::PrivateVehicle => 'Private vehicle',
            self::EntryFees => 'Entry fees included',
        };
    }
}
